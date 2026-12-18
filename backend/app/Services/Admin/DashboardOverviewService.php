<?php

namespace App\Services\Admin;

use App\Enums\Auth\RoleSlug;
use App\Enums\Order\OrderStatus;
use App\Enums\Order\PaymentStatus;
use App\Models\Auth\User;
use App\Models\Catalog\Inventory;
use App\Models\Catalog\Product;
use App\Models\Catalog\Review;
use App\Models\Order\Order;
use App\Models\Order\OrderItem;
use App\Models\Order\Payment;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

/**
 * Aggregates live store KPIs, action alerts, sales trends, and operational lists
 * for the admin dashboard overview.
 */
class DashboardOverviewService
{
    /**
     * @return array<string, mixed>
     */
    public function execute(string $period = '30d'): array
    {
        $period = in_array($period, ['7d', '30d', '90d', '365d'], true) ? $period : '30d';
        [$from, $to, $prevFrom, $prevTo] = $this->resolveWindows($period);
        $cancelled = OrderStatus::cancelledValues();

        return [
            'range' => [
                'period' => $period,
                'from' => $from->toDateString(),
                'to' => $to->toDateString(),
            ],
            'today' => $this->buildTodaySummary($cancelled),
            'kpis' => $this->buildKpis($from, $to, $prevFrom, $prevTo, $cancelled),
            'attention' => $this->buildAttentionSummary(),
            'trend' => $this->buildTrend($period, $from, $to, $cancelled),
            'order_status_breakdown' => $this->buildOrderStatusBreakdown($from, $to),
            'payment_method_breakdown' => $this->buildPaymentMethodBreakdown($from, $to, $cancelled),
            'top_products' => $this->buildTopProducts($from, $to, $cancelled),
            'low_stock_alerts' => $this->buildLowStockAlerts(),
            'recent_orders' => $this->buildRecentOrders(),
        ];
    }

    /**
     * @return array{0: Carbon, 1: Carbon, 2: Carbon, 3: Carbon}
     */
    private function resolveWindows(string $period): array
    {
        $to = now()->endOfDay();

        $from = match ($period) {
            '7d' => now()->subDays(6)->startOfDay(),
            '90d' => now()->subDays(89)->startOfDay(),
            '365d' => now()->subMonths(11)->startOfMonth(),
            default => now()->subDays(29)->startOfDay(),
        };

        $prevTo = $from->copy()->subSecond();
        $spanSeconds = max(1, (int) $from->diffInSeconds($to));
        $prevFrom = $prevTo->copy()->subSeconds($spanSeconds);

        return [$from, $to, $prevFrom, $prevTo];
    }

    /**
     * @param  list<string>  $cancelled
     * @return array{revenue: float, orders_count: int, paid_revenue: float}
     */
    private function buildTodaySummary(array $cancelled): array
    {
        $todayStart = now()->startOfDay();
        $todayEnd = now()->endOfDay();

        $row = $this->activeOrdersInRange($todayStart, $todayEnd, $cancelled)
            ->selectRaw('COUNT(*) as orders_count')
            ->selectRaw('COALESCE(SUM(grand_total), 0) as revenue')
            ->selectRaw('COALESCE(SUM(CASE WHEN payment_status = ? THEN grand_total ELSE 0 END), 0) as paid_revenue', [PaymentStatus::Paid->value])
            ->first();

        return [
            'revenue' => round((float) ($row->revenue ?? 0), 2),
            'orders_count' => (int) ($row->orders_count ?? 0),
            'paid_revenue' => round((float) ($row->paid_revenue ?? 0), 2),
        ];
    }

    /**
     * @param  list<string>  $cancelled
     * @return array<string, mixed>
     */
    private function buildKpis(
        Carbon $from,
        Carbon $to,
        Carbon $prevFrom,
        Carbon $prevTo,
        array $cancelled,
    ): array {
        $current = $this->activeOrdersInRange($from, $to, $cancelled)
            ->selectRaw('COUNT(*) as orders_count')
            ->selectRaw('COALESCE(SUM(grand_total), 0) as revenue')
            ->selectRaw('COALESCE(SUM(CASE WHEN payment_status = ? THEN grand_total ELSE 0 END), 0) as paid_revenue', [PaymentStatus::Paid->value])
            ->first();

        $previous = $this->activeOrdersInRange($prevFrom, $prevTo, $cancelled)
            ->selectRaw('COUNT(*) as orders_count')
            ->selectRaw('COALESCE(SUM(grand_total), 0) as revenue')
            ->first();

        $revenue = round((float) ($current->revenue ?? 0), 2);
        $prevRevenue = round((float) ($previous->revenue ?? 0), 2);
        $ordersCount = (int) ($current->orders_count ?? 0);
        $prevOrdersCount = (int) ($previous->orders_count ?? 0);

        $cancelledCount = Order::query()
            ->whereIn('status', $cancelled)
            ->whereRaw('COALESCE(placed_at, created_at) >= ?', [$from])
            ->whereRaw('COALESCE(placed_at, created_at) <= ?', [$to])
            ->count();

        $profitRow = OrderItem::query()
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->join('products', 'products.id', '=', 'order_items.product_id')
            ->whereNull('orders.deleted_at')
            ->whereNotIn('orders.status', $cancelled)
            ->whereNotNull('products.cost_price')
            ->whereRaw('COALESCE(orders.placed_at, orders.created_at) >= ?', [$from])
            ->whereRaw('COALESCE(orders.placed_at, orders.created_at) <= ?', [$to])
            ->selectRaw('COALESCE(SUM(order_items.total_price), 0) as costed_revenue')
            ->selectRaw('COALESCE(SUM(order_items.quantity * products.cost_price), 0) as total_cost')
            ->first();

        $costedRevenue = round((float) ($profitRow->costed_revenue ?? 0), 2);
        $totalCost = round((float) ($profitRow->total_cost ?? 0), 2);
        $estimatedProfit = $costedRevenue > 0 ? round($costedRevenue - $totalCost, 2) : null;
        $marginPercent = $costedRevenue > 0 && $estimatedProfit !== null
            ? round(($estimatedProfit / $costedRevenue) * 100, 1)
            : null;

        $customerQuery = User::query()->whereHas(
            'roles',
            fn (Builder $roleQuery) => $roleQuery->where('slug', RoleSlug::Customer->value)
        );

        $totalCustomers = (clone $customerQuery)->count();
        $newCustomers = (clone $customerQuery)
            ->where('created_at', '>=', $from)
            ->where('created_at', '<=', $to)
            ->count();

        $repeatCustomers = Order::query()
            ->whereNotNull('user_id')
            ->whereNotIn('status', $cancelled)
            ->select('user_id')
            ->groupBy('user_id')
            ->havingRaw('COUNT(*) >= 2')
            ->get()
            ->count();

        $activeProducts = Product::query()->where('is_active', true)->count();

        return [
            'revenue' => $revenue,
            'previous_revenue' => $prevRevenue,
            'revenue_delta_percent' => $this->percentDelta($revenue, $prevRevenue),
            'paid_revenue' => round((float) ($current->paid_revenue ?? 0), 2),
            'orders_count' => $ordersCount,
            'previous_orders_count' => $prevOrdersCount,
            'orders_delta_percent' => $this->percentDelta((float) $ordersCount, (float) $prevOrdersCount),
            'average_order_value' => $ordersCount > 0 ? round($revenue / $ordersCount, 2) : 0.0,
            'estimated_profit' => $estimatedProfit,
            'margin_percent' => $marginPercent,
            'costed_revenue' => $costedRevenue,
            'cancelled_orders_count' => $cancelledCount,
            'total_customers' => $totalCustomers,
            'new_customers' => $newCustomers,
            'repeat_customers' => $repeatCustomers,
            'active_products' => $activeProducts,
        ];
    }

    /**
     * @return array<string, int>
     */
    private function buildAttentionSummary(): array
    {
        $pendingOrders = Order::query()
            ->where('status', OrderStatus::Pending->value)
            ->count();

        $pendingPaymentProofs = Payment::query()
            ->where('proof_status', 'pending_review')
            ->whereHas('order')
            ->count();

        $lowStockItems = Inventory::query()
            ->whereHas('product')
            ->whereRaw('(quantity - reserved_quantity) > 0')
            ->whereRaw('(quantity - reserved_quantity) <= low_stock_threshold')
            ->count();

        $outOfStockItems = Inventory::query()
            ->whereHas('product')
            ->whereRaw('(quantity - reserved_quantity) <= 0')
            ->count();

        $pendingReviews = Review::query()
            ->where('status', 'pending')
            ->count();

        return [
            'pending_orders' => $pendingOrders,
            'pending_payment_proofs' => $pendingPaymentProofs,
            'low_stock_items' => $lowStockItems,
            'out_of_stock_items' => $outOfStockItems,
            'pending_reviews' => $pendingReviews,
        ];
    }

    /**
     * @param  list<string>  $cancelled
     * @return list<array{label: string, revenue: float, orders: int}>
     */
    private function buildTrend(string $period, Carbon $from, Carbon $to, array $cancelled): array
    {
        $rows = $this->activeOrdersInRange($from, $to, $cancelled)
            ->select(['placed_at', 'created_at', 'grand_total'])
            ->get();

        $unit = match ($period) {
            '365d' => 'month',
            '90d' => 'week',
            default => 'day',
        };

        $cursor = $from->copy();
        if ($unit === 'week') {
            $cursor = $cursor->startOfWeek();
        } elseif ($unit === 'month') {
            $cursor = $cursor->startOfMonth();
        }

        $buckets = [];
        while ($cursor->lessThanOrEqualTo($to)) {
            [$key, $label] = $this->bucketKeyAndLabel($cursor, $unit);
            $buckets[$key] = [
                'label' => $label,
                'revenue' => 0.0,
                'orders' => 0,
            ];

            $cursor = match ($unit) {
                'month' => $cursor->copy()->addMonth(),
                'week' => $cursor->copy()->addWeek(),
                default => $cursor->copy()->addDay(),
            };
        }

        foreach ($rows as $order) {
            $timestamp = $order->placed_at ?? $order->created_at;
            if (! $timestamp) {
                continue;
            }

            [$key] = $this->bucketKeyAndLabel(Carbon::parse($timestamp), $unit);
            if (! isset($buckets[$key])) {
                continue;
            }

            $buckets[$key]['revenue'] += (float) $order->grand_total;
            $buckets[$key]['orders'] += 1;
        }

        return array_values(array_map(fn (array $bucket): array => [
            'label' => $bucket['label'],
            'revenue' => round($bucket['revenue'], 2),
            'orders' => $bucket['orders'],
        ], $buckets));
    }

    /**
     * @return list<array{status: string, count: int, revenue: float}>
     */
    private function buildOrderStatusBreakdown(Carbon $from, Carbon $to): array
    {
        $rows = Order::query()
            ->whereRaw('COALESCE(placed_at, created_at) >= ?', [$from])
            ->whereRaw('COALESCE(placed_at, created_at) <= ?', [$to])
            ->select('status')
            ->selectRaw('COUNT(*) as total_count')
            ->selectRaw('COALESCE(SUM(grand_total), 0) as revenue')
            ->groupBy('status')
            ->get()
            ->keyBy('status');

        $orderedStatuses = [
            OrderStatus::Pending->value,
            OrderStatus::Confirmed->value,
            OrderStatus::Processing->value,
            OrderStatus::Shipped->value,
            OrderStatus::Delivered->value,
            OrderStatus::Cancelled->value,
        ];

        $breakdown = [];
        foreach ($orderedStatuses as $status) {
            $row = $rows->get($status);
            $count = (int) ($row->total_count ?? 0);
            $revenue = round((float) ($row->revenue ?? 0), 2);

            if ($status === OrderStatus::Cancelled->value) {
                $canceledRow = $rows->get(OrderStatus::Canceled->value);
                $refundedRow = $rows->get(OrderStatus::Refunded->value);
                $count += (int) ($canceledRow->total_count ?? 0) + (int) ($refundedRow->total_count ?? 0);
                $revenue = round(
                    $revenue + (float) ($canceledRow->revenue ?? 0) + (float) ($refundedRow->revenue ?? 0),
                    2
                );
            }

            if ($count > 0 || $status !== OrderStatus::Cancelled->value) {
                $breakdown[] = [
                    'status' => $status,
                    'count' => $count,
                    'revenue' => $revenue,
                ];
            }
        }

        return $breakdown;
    }

    /**
     * @param  list<string>  $cancelled
     * @return list<array{method: string, count: int, revenue: float}>
     */
    private function buildPaymentMethodBreakdown(Carbon $from, Carbon $to, array $cancelled): array
    {
        $rows = $this->activeOrdersInRange($from, $to, $cancelled)
            ->selectRaw("COALESCE(payment_method, 'cash_on_delivery') as method")
            ->selectRaw('COUNT(*) as total_count')
            ->selectRaw('COALESCE(SUM(grand_total), 0) as revenue')
            ->groupByRaw("COALESCE(payment_method, 'cash_on_delivery')")
            ->orderByDesc('revenue')
            ->get();

        return $rows->map(fn ($row): array => [
            'method' => (string) $row->method,
            'count' => (int) $row->total_count,
            'revenue' => round((float) $row->revenue, 2),
        ])->values()->all();
    }

    /**
     * @param  list<string>  $cancelled
     * @return list<array<string, mixed>>
     */
    private function buildTopProducts(Carbon $from, Carbon $to, array $cancelled): array
    {
        $rows = OrderItem::query()
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->join('products', 'products.id', '=', 'order_items.product_id')
            ->whereNull('orders.deleted_at')
            ->whereNull('products.deleted_at')
            ->whereNotIn('orders.status', $cancelled)
            ->whereRaw('COALESCE(orders.placed_at, orders.created_at) >= ?', [$from])
            ->whereRaw('COALESCE(orders.placed_at, orders.created_at) <= ?', [$to])
            ->select([
                'products.id',
                'products.name',
                'products.sku',
                'products.stock_quantity',
                'products.price',
            ])
            ->selectRaw('COALESCE(SUM(order_items.quantity), 0) as units_sold')
            ->selectRaw('COALESCE(SUM(order_items.total_price), 0) as revenue')
            ->groupBy([
                'products.id',
                'products.name',
                'products.sku',
                'products.stock_quantity',
                'products.price',
            ])
            ->orderByDesc('revenue')
            ->orderByDesc('units_sold')
            ->limit(5)
            ->get();

        return $rows->map(fn ($row): array => [
            'id' => (int) $row->id,
            'name' => (string) $row->name,
            'sku' => (string) $row->sku,
            'stock_quantity' => (int) $row->stock_quantity,
            'price' => round((float) $row->price, 2),
            'units_sold' => (int) $row->units_sold,
            'revenue' => round((float) $row->revenue, 2),
        ])->values()->all();
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function buildLowStockAlerts(): array
    {
        $items = Inventory::query()
            ->whereHas('product')
            ->whereRaw('(quantity - reserved_quantity) <= low_stock_threshold')
            ->with([
                'product:id,name,sku',
                'variant:id,name,sku',
            ])
            ->orderByRaw('(quantity - reserved_quantity) ASC')
            ->orderBy('id')
            ->limit(5)
            ->get();

        return $items->map(function (Inventory $inventory): array {
            $available = $inventory->availableQuantity();

            return [
                'inventory_id' => $inventory->id,
                'product_id' => $inventory->product_id,
                'product_name' => $inventory->product?->name ?? '—',
                'variant_name' => $inventory->variant?->name,
                'sku' => $inventory->variant?->sku ?? $inventory->product?->sku ?? '—',
                'available_quantity' => $available,
                'low_stock_threshold' => (int) $inventory->low_stock_threshold,
                'stock_status' => $available <= 0 ? 'out_of_stock' : 'low_stock',
            ];
        })->values()->all();
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function buildRecentOrders(): array
    {
        /** @var Collection<int, Order> $orders */
        $orders = Order::query()
            ->with(['user:id,name'])
            ->withCount('items')
            ->latest('id')
            ->limit(6)
            ->get();

        return $orders->map(function (Order $order): array {
            $customerName = $order->customer_name
                ?? $order->user?->name
                ?? ($order->shipping_address['full_name'] ?? null)
                ?? $order->customer_email
                ?? 'Guest';

            return [
                'id' => $order->id,
                'order_number' => $order->order_number,
                'customer_name' => (string) $customerName,
                'status' => (string) $order->status,
                'payment_status' => (string) $order->payment_status,
                'payment_method' => (string) ($order->payment_method ?? 'cash_on_delivery'),
                'grand_total' => round((float) $order->grand_total, 2),
                'items_count' => (int) ($order->items_count ?? 0),
                'placed_at' => ($order->placed_at ?? $order->created_at)?->toISOString(),
            ];
        })->values()->all();
    }

    /**
     * @param  list<string>  $cancelled
     */
    private function activeOrdersInRange(Carbon $from, Carbon $to, array $cancelled): Builder
    {
        return Order::query()
            ->whereNotIn('status', $cancelled)
            ->whereRaw('COALESCE(placed_at, created_at) >= ?', [$from])
            ->whereRaw('COALESCE(placed_at, created_at) <= ?', [$to]);
    }

    private function percentDelta(float $current, float $previous): ?float
    {
        if ($previous <= 0.0) {
            return null;
        }

        return round((($current - $previous) / $previous) * 100, 1);
    }

    /**
     * @return array{0: string, 1: string}
     */
    private function bucketKeyAndLabel(Carbon $date, string $unit): array
    {
        return match ($unit) {
            'month' => [$date->format('Y-m'), $date->format('M Y')],
            'week' => [$date->format('o-\WW'), $date->format('M j')],
            default => [$date->toDateString(), $date->format('M j')],
        };
    }
}
