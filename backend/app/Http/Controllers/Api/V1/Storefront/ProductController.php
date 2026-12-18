<?php

namespace App\Http\Controllers\Api\V1\Storefront;

use App\Actions\Catalog\RecalculateProductRatingAction;
use App\Http\Controllers\Controller;
use App\Http\Resources\Storefront\ProductResource;
use App\Models\Catalog\Product;
use App\Support\ApiResponse;
use App\Support\CatalogCache;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class ProductController extends Controller
{
    private const LIST_TTL = 300;

    private const DETAIL_TTL = 600;

    public function __construct(
        private readonly RecalculateProductRatingAction $ratingSummary,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $params = [
            'q' => trim((string) $request->query('q', $request->query('search', ''))),
            'category' => trim((string) $request->query('category', '')),
            'brand' => trim((string) $request->query('brand', '')),
            'featured' => $request->boolean('featured'),
            'sort' => (string) $request->query('sort', 'latest'),
            'page' => max((int) $request->query('page', 1), 1),
            'per_page' => min(max((int) $request->query('per_page', 20), 1), 50),
        ];

        $payload = Cache::remember(
            CatalogCache::key('products:'.md5(serialize($params))),
            self::LIST_TTL,
            fn () => CatalogCache::serialize($this->listPayload($params))
        );

        return ApiResponse::success($payload, 'Products retrieved');
    }

    public function show(string $slug): JsonResponse
    {
        $payload = Cache::remember(
            CatalogCache::key('product:'.$slug),
            self::DETAIL_TTL,
            fn () => CatalogCache::serialize($this->detailPayload($slug))
        );

        return ApiResponse::success($payload, 'Product retrieved');
    }

    /**
     * @param  array<string, mixed>  $params
     * @return array<string, mixed>
     */
    private function listPayload(array $params): array
    {
        $paginator = $this->paginateForStorefront(
            $params,
            $params['per_page'],
            $params['page']
        );

        return [
            'items' => ProductResource::collection($paginator->items())->resolve(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function detailPayload(string $slug): array
    {
        $product = $this->baseActiveQuery()
            ->where('slug', $slug)
            ->with('images')
            ->firstOrFail();

        $related = $this->baseActiveQuery()
            ->where('category_id', $product->category_id)
            ->where('id', '!=', $product->id)
            ->latest('id')
            ->limit(4)
            ->get();

        return [
            'product' => (new ProductResource($product))->resolve(),
            'related' => ProductResource::collection($related)->resolve(),
            'rating_summary' => $this->ratingSummary->summaryForProduct($product),
        ];
    }

    private function baseActiveQuery(): Builder
    {
        return Product::query()
            ->where('is_active', true)
            ->with([
                'category:id,name,slug',
                'brand' => fn ($brand) => $brand
                    ->where('is_active', true)
                    ->select('brands.id', 'brands.name', 'brands.slug'),
                'primaryImage',
                'baseInventory:id,product_id,product_variant_id,quantity,reserved_quantity,low_stock_threshold',
                'activeVariants.inventory:id,product_id,product_variant_id,quantity,reserved_quantity,low_stock_threshold',
            ]);
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    private function paginateForStorefront(array $filters, int $perPage, int $page): LengthAwarePaginator
    {
        $query = $this->baseActiveQuery();

        if (($filters['q'] ?? '') !== '') {
            $search = (string) $filters['q'];

            $query->where(function (Builder $builder) use ($search): void {
                $builder
                    ->where('name', 'ilike', "%{$search}%")
                    ->orWhere('sku', 'ilike', "%{$search}%")
                    ->orWhereHas('brand', fn (Builder $brand) => $brand->where('name', 'ilike', "%{$search}%"));
            });
        }

        if (($filters['category'] ?? '') !== '') {
            $category = (string) $filters['category'];
            $query->whereHas('category', fn (Builder $builder) => $builder->where('slug', $category));
        }

        if (($filters['brand'] ?? '') !== '') {
            $brandSlug = (string) $filters['brand'];
            $query->whereHas('brand', fn (Builder $builder) => $builder
                ->where('slug', $brandSlug)
                ->where('is_active', true));
        }

        if (! empty($filters['featured'])) {
            $query->where('is_featured', true);
        }

        match ($filters['sort'] ?? 'latest') {
            'price-asc' => $query->orderBy('price')->orderByDesc('id'),
            'price-desc' => $query->orderByDesc('price')->orderByDesc('id'),
            'popular' => $query->orderByDesc('average_rating')->orderByDesc('reviews_count')->orderByDesc('id'),
            'offers' => $query->whereNotNull('compare_at_price')->orderByDesc('id'),
            default => $query->latest('published_at')->latest('id'),
        };

        return $query->paginate($perPage, ['*'], 'page', $page);
    }
}
