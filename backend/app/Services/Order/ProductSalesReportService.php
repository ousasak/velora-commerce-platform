<?php

namespace App\Services\Order;

use App\Enums\Order\OrderStatus;
use App\Models\Catalog\Product;
use App\Models\Order\Order;
use App\Models\Order\OrderItem;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

/**
 * Builds product sales, margin, trend, and category/brand breakdown analytics.
 */
class ProductSalesReportService
{
    /**
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function execute(array $filters = []): array
    {
        $period = (string) ($filters['period'] ?? '30d');
        $fromInput = isset($filters['from']) && $filters['from'] !== '' ? (string) $filters['from'] : null;
        $toInput = isset($filters['to']) && $filters['to'] !== '' ? (string) $filters['to'] : null;
        $categoryId = isset($filters['category_id']) && $filters['category_id'] !== '' ? (int) $filters['category_id'] : null;
        $brandId = isset($filters['brand_id']) && $filters['brand_id'] !== '' ? (int) $filters['brand_id'] : null;
        $search = trim((string) ($filters['search'] ?? ''));
        $status = (string) ($filters['status'] ?? 'all');
        $salesFilter = (string) ($filters['sales'] ?? 'all');
        $sort = (string) ($filters['sort'] ?? 'revenue');
        $direction = ($filters['direction'] ?? 'desc') === 'asc' ? 'asc' : 'desc';
        $perPage = (int) ($filters['per_page'] ?? 15);

        $cancelled = OrderStatus::cancelledValues();
        [$from, $to] = $this->resolveRange($period, $fromInput, $toInput);

        $sales = OrderItem::query()
            ->select('order_items.product_id')
            ->selectRaw('COALESCE(SUM(order_items.quantity), 0) as units_sold')
            ->selectRaw('COALESCE(SUM(order_items.total_price), 0) as revenue')
            ->selectRaw('COUNT(DISTINCT order_items.order_id) as orders_count')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->whereNull('orders.deleted_at')
            ->whereNotNull('order_items.product_id')
            ->whereNotNull('orders.placed_at')
            ->whereNotIn('orders.status', $cancelled)
            ->when($from, fn (Builder $query) => $query->where('orders.placed_at', '>=', $from))
            ->when($to, fn (Builder $query) => $query->where('orders.placed_at', '<=', $to))
            ->groupBy('order_items.product_id');

        $base = Product::query()->leftJoinSub($sales, 'sales', 'sales.product_id', '=', 'products.id');
        $this->applyProductFilters($base, $search, $categoryId, $brandId, $status);
        $this->applySalesFilter($base, $salesFilter);

        $summaryRow = (clone $base)
            ->selectRaw('COUNT(products.id) as product_count')
            ->selectRaw('SUM(CASE WHEN products.is_active THEN 1 ELSE 0 END) as active_count')
            ->selectRaw('SUM(CASE WHEN products.track_inventory AND products.stock_quantity > 0 AND products.stock_quantity <= 5 THEN 1 ELSE 0 END) as low_stock_count')
            ->selectRaw('SUM(CASE WHEN products.track_inventory AND products.stock_quantity <= 0 THEN 1 ELSE 0 END) as out_of_stock_count')
            ->selectRaw('COALESCE(SUM(sales.units_sold), 0) as units_sold')
            ->selectRaw('COALESCE(SUM(sales.revenue), 0) as revenue')
            ->selectRaw('COALESCE(SUM(CASE WHEN products.cost_price IS NULL THEN 0 ELSE COALESCE(sales.revenue, 0) - (COALESCE(sales.units_sold, 0) * products.cost_price) END), 0) as margin')
            ->selectRaw('SUM(CASE WHEN products.cost_price IS NULL THEN 0 ELSE 1 END) as costed_products')
            ->first();

        $ordersCount = Order::query()
            ->whereNotIn('status', $cancelled)
            ->whereNotNull('placed_at')
            ->when($from, fn (Builder $query) => $query->where('placed_at', '>=', $from))
            ->when($to, fn (Builder $query) => $query->where('placed_at', '<=', $to))
            ->whereHas('items.product', fn (Builder $product) => $this->applyProductFilters($product, $search, $categoryId, $brandId, $status))
            ->count();

        $revenue = (float) ($summaryRow->revenue ?? 0);

        $list = (clone $base)
            ->with(['category:id,name', 'brand:id,name', 'primaryImage:id,product_id,url,path'])
            ->select('products.*')
            ->selectRaw('COALESCE(sales.units_sold, 0) as units_sold')
            ->selectRaw('COALESCE(sales.revenue, 0) as revenue')
            ->selectRaw('COALESCE(sales.orders_count, 0) as orders_count');

        match ($sort) {
            'units' => $list->orderBy('units_sold', $direction),
            'orders' => $list->orderBy('orders_count', $direction),
            'stock' => $list->orderBy('products.stock_quantity', $direction),
            'price' => $list->orderBy('products.price', $direction),
            'name' => $list->orderBy('products.name', $direction),
            'margin' => $list->orderByRaw(
                '(CASE WHEN products.cost_price IS NULL THEN 0 ELSE COALESCE(sales.revenue, 0) - (COALESCE(sales.units_sold, 0) * products.cost_price) END) '.$direction
            ),
            default => $list->orderBy('revenue', $direction),
        };

        $paginator = $list->orderBy('products.id')->paginate($perPage);

        return [
            'range' => [
                'period' => $period,
                'from' => $from?->toDateString(),
                'to' => $to?->toDateString(),
            ],
            'summary' => [
                'product_count' => (int) ($summaryRow->product_count ?? 0),
                'active_count' => (int) ($summaryRow->active_count ?? 0),
                'low_stock_count' => (int) ($summaryRow->low_stock_count ?? 0),
                'out_of_stock_count' => (int) ($summaryRow->out_of_stock_count ?? 0),
                'units_sold' => (int) ($summaryRow->units_sold ?? 0),
                'revenue' => round($revenue, 2),
                'orders_count' => $ordersCount,
                'average_order_value' => $ordersCount > 0 ? round($revenue / $ordersCount, 2) : 0.0,
                'margin' => round((float) ($summaryRow->margin ?? 0), 2),
                'costed_products' => (int) ($summaryRow->costed_products ?? 0),
            ],
            'items' => collect($paginator->items())->map(function (Product $product) use ($revenue): array {
                $itemRevenue = (float) $product->revenue;
                $cost = $product->cost_price !== null ? (float) $product->cost_price : null;
                $margin = $cost !== null ? $itemRevenue - ((int) $product->units_sold * $cost) : null;

                return [
                    'id' => $product->id,
                    'name' => $product->name,
                    'slug' => $product->slug,
                    'sku' => $product->sku,
                    'price' => (float) $product->price,
                    'cost_price' => $cost,
                    'margin' => $margin !== null ? round($margin, 2) : null,
                    'margin_percent' => $margin !== null && $itemRevenue > 0 ? round(($margin / $itemRevenue) * 100, 1) : null,
                    'stock_quantity' => (int) $product->stock_quantity,
                    'track_inventory' => (bool) $product->track_inventory,
                    'is_active' => (bool) $product->is_active,
                    'is_featured' => (bool) $product->is_featured,
                    'category' => $product->category ? [
                        'id' => $product->category->id,
                        'name' => $product->category->name,
                    ] : null,
                    'brand' => $product->brand ? [
                        'id' => $product->brand->id,
                        'name' => $product->brand->name,
                    ] : null,
                    'image_url' => $product->primaryImage
                        ? ($product->primaryImage->url ?: $product->primaryImage->path)
                        : null,
                    'units_sold' => (int) $product->units_sold,
                    'revenue' => round($itemRevenue, 2),
                    'orders_count' => (int) $product->orders_count,
                    'share_of_revenue' => $revenue > 0 ? round(($itemRevenue / $revenue) * 100, 1) : 0.0,
                ];
            })->all(),
            'pagination' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
            'categories' => $this->buildBreakdown((clone $base), 'categories', 'category_id', 'Uncategorized'),
            'brands' => $this->buildBreakdown((clone $base), 'brands', 'brand_id', 'Unbranded'),
            'trend' => $this->buildTrend(
                OrderItem::query()
                    ->selectRaw('DATE(orders.placed_at) as day')
                    ->selectRaw('COALESCE(SUM(order_items.quantity), 0) as units')
                    ->selectRaw('COALESCE(SUM(order_items.total_price), 0) as revenue')
                    ->join('orders', 'orders.id', '=', 'order_items.order_id')
                    ->join('products', 'products.id', '=', 'order_items.product_id')
                    ->whereNull('orders.deleted_at')
                    ->whereNotNull('orders.placed_at')
                    ->whereNotIn('orders.status', $cancelled)
                    ->when($from, fn (Builder $query) => $query->where('orders.placed_at', '>=', $from))
                    ->when($to, fn (Builder $query) => $query->where('orders.placed_at', '<=', $to))
                    ->when($search !== '', function (Builder $query) use ($search): void {
                        $operator = $query->getConnection()->getDriverName() === 'pgsql' ? 'ilike' : 'like';
                        $query->where(function (Builder $builder) use ($search, $operator): void {
                            $builder
                                ->where('products.name', $operator, "%{$search}%")
                                ->orWhere('products.sku', $operator, "%{$search}%");
                        });
                    })
                    ->when($categoryId !== null, fn (Builder $query) => $query->where('products.category_id', $categoryId))
                    ->when($brandId !== null, fn (Builder $query) => $query->where('products.brand_id', $brandId))
                    ->groupByRaw('DATE(orders.placed_at)')
                    ->orderByRaw('DATE(orders.placed_at)')
                    ->get(),
                $from,
                $to,
            ),
        ];
    }

    private function applyProductFilters(Builder $query, string $search, ?int $categoryId, ?int $brandId, string $status): void
    {
        $table = $query->getModel()->getTable();

        if ($search !== '') {
            $operator = $query->getConnection()->getDriverName() === 'pgsql' ? 'ilike' : 'like';
            $query->where(function (Builder $builder) use ($table, $search, $operator): void {
                $builder
                    ->where("{$table}.name", $operator, "%{$search}%")
                    ->orWhere("{$table}.sku", $operator, "%{$search}%")
                    ->orWhereHas('brand', fn (Builder $brand) => $brand->where('name', $operator, "%{$search}%"));
            });
        }

        if ($categoryId !== null) {
            $query->where("{$table}.category_id", $categoryId);
        }

        if ($brandId !== null) {
            $query->where("{$table}.brand_id", $brandId);
        }

        match ($status) {
            'active' => $query->where("{$table}.is_active", true),
            'inactive' => $query->where("{$table}.is_active", false),
            'featured' => $query->where("{$table}.is_featured", true),
            'low_stock' => $query
                ->where("{$table}.track_inventory", true)
                ->where("{$table}.stock_quantity", '>', 0)
                ->where("{$table}.stock_quantity", '<=', 5),
            'out_of_stock' => $query
                ->where("{$table}.track_inventory", true)
                ->where("{$table}.stock_quantity", '<=', 0),
            default => null,
        };
    }

    private function applySalesFilter(Builder $query, string $sales): void
    {
        if ($sales === 'with') {
            $query->where('sales.units_sold', '>', 0);
        }

        if ($sales === 'without') {
            $query->where(function (Builder $builder): void {
                $builder->whereNull('sales.units_sold')->orWhere('sales.units_sold', 0);
            });
        }
    }

    /**
     * @return array{0: ?Carbon, 1: ?Carbon}
     */
    private function resolveRange(string $period, ?string $from, ?string $to): array
    {
        $end = now()->endOfDay();

        if ($period === 'all') {
            return [null, null];
        }

        if ($period === 'custom') {
            $start = $from ? Carbon::parse($from)->startOfDay() : now()->subDays(29)->startOfDay();
            $finish = $to ? Carbon::parse($to)->endOfDay() : $end;

            if ($start->greaterThan($finish)) {
                return [$finish->copy()->startOfDay(), $start->copy()->endOfDay()];
            }

            return [$start, $finish];
        }

        $days = match ($period) {
            '7d' => 6,
            '90d' => 89,
            '365d' => 364,
            default => 29,
        };

        return [now()->subDays($days)->startOfDay(), $end];
    }

    /**
     * @return list<array{id: int|null, name: string, products: int, units: int, revenue: float}>
     */
    private function buildBreakdown(Builder $base, string $relationTable, string $foreignKey, string $fallbackLabel): array
    {
        return $base
            ->leftJoin($relationTable, "{$relationTable}.id", '=', "products.{$foreignKey}")
            ->selectRaw("{$relationTable}.id as relation_id")
            ->selectRaw("{$relationTable}.name as relation_name")
            ->selectRaw('COUNT(products.id) as products')
            ->selectRaw('COALESCE(SUM(sales.units_sold), 0) as units')
            ->selectRaw('COALESCE(SUM(sales.revenue), 0) as revenue')
            ->groupBy("{$relationTable}.id", "{$relationTable}.name")
            ->orderByDesc('revenue')
            ->limit(6)
            ->get()
            ->map(fn (object $row): array => [
                'id' => $row->relation_id !== null ? (int) $row->relation_id : null,
                'name' => $row->relation_name !== null ? (string) $row->relation_name : $fallbackLabel,
                'products' => (int) $row->products,
                'units' => (int) $row->units,
                'revenue' => round((float) $row->revenue, 2),
            ])
            ->all();
    }

    /**
     * @return list<array{label: string, revenue: float, units: int}>
     */
    private function buildTrend(Collection $rows, ?Carbon $from, ?Carbon $to): array
    {
        $points = [];

        foreach ($rows as $row) {
            if (! $row->day) {
                continue;
            }

            $day = Carbon::parse($row->day)->toDateString();
            $points[$day] = [
                'units' => (int) $row->units,
                'revenue' => (float) $row->revenue,
            ];
        }

        if ($points === [] && ($from === null || $to === null)) {
            return [];
        }

        $start = ($from ?? Carbon::parse(array_key_first($points)))->copy()->startOfDay();
        $end = ($to ?? Carbon::parse(array_key_last($points)))->copy()->startOfDay();

        if ($start->greaterThan($end)) {
            [$start, $end] = [$end->copy(), $start->copy()];
        }

        $span = (int) $start->diffInDays($end);
        $unit = $span > 120 ? 'month' : ($span > 45 ? 'week' : 'day');
        $cursor = $start->copy();

        if ($unit === 'week') {
            $cursor = $cursor->startOfWeek();
        }

        if ($unit === 'month') {
            $cursor = $cursor->startOfMonth();
        }

        $buckets = [];

        while ($cursor->lessThanOrEqualTo($end)) {
            [$key, $label] = match ($unit) {
                'month' => [$cursor->format('Y-m'), $cursor->format('M Y')],
                'week' => [$cursor->format('o-\WW'), $cursor->format('M j')],
                default => [$cursor->toDateString(), $cursor->format('M j')],
            };

            $buckets[$key] = [
                'date' => $cursor->toDateString(),
                'label' => $label,
                'revenue' => 0.0,
                'units' => 0,
            ];

            $cursor = match ($unit) {
                'month' => $cursor->copy()->addMonth(),
                'week' => $cursor->copy()->addWeek(),
                default => $cursor->copy()->addDay(),
            };
        }

        foreach ($points as $day => $value) {
            $date = Carbon::parse($day);
            $key = match ($unit) {
                'month' => $date->format('Y-m'),
                'week' => $date->format('o-\WW'),
                default => $date->toDateString(),
            };

            if (! isset($buckets[$key])) {
                continue;
            }

            $buckets[$key]['revenue'] += $value['revenue'];
            $buckets[$key]['units'] += $value['units'];
        }

        return array_values(array_map(fn (array $bucket) => [
            'date' => $bucket['date'],
            'label' => $bucket['label'],
            'revenue' => round($bucket['revenue'], 2),
            'units' => $bucket['units'],
        ], $buckets));
    }
}
