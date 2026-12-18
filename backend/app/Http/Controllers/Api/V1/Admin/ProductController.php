<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Actions\Catalog\CreateProductAction;
use App\Actions\Catalog\DeleteProductAction;
use App\Actions\Catalog\UpdateProductAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreProductRequest;
use App\Http\Requests\Admin\UpdateProductRequest;
use App\Http\Resources\Storefront\ProductResource;
use App\Models\Catalog\Brand;
use App\Models\Catalog\Category;
use App\Models\Catalog\Product;
use App\Support\ApiResponse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ProductController extends Controller
{
    public function __construct(
        private readonly CreateProductAction $createProduct,
        private readonly UpdateProductAction $updateProduct,
        private readonly DeleteProductAction $deleteProduct,
    ) {}

    public function options(): JsonResponse
    {
        return ApiResponse::success([
            'categories' => Category::query()
                ->where('is_active', true)
                ->orderBy('sort_order')
                ->orderBy('name')
                ->get(['id', 'name', 'slug']),
            'brands' => Brand::query()
                ->where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'name', 'slug']),
        ], 'Catalog options retrieved');
    }

    public function index(Request $request): JsonResponse
    {
        $filters = [
            'search' => trim((string) $request->query('search', '')),
        ];

        if ($request->filled('category_id')) {
            $filters['category_id'] = (int) $request->query('category_id');
        }

        if ($request->filled('brand_id')) {
            $filters['brand_id'] = (int) $request->query('brand_id');
        }

        if ($request->filled('is_active')) {
            $filters['is_active'] = filter_var($request->query('is_active'), FILTER_VALIDATE_BOOLEAN);
        }

        if ($request->filled('is_featured')) {
            $filters['is_featured'] = filter_var($request->query('is_featured'), FILTER_VALIDATE_BOOLEAN);
        }

        $perPage = min(max((int) $request->query('per_page', 15), 5), 50);

        $query = Product::query()
            ->with(['category:id,name,slug', 'brand:id,name,slug', 'primaryImage']);

        if ($filters['search'] !== '') {
            $search = $filters['search'];
            $like = DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';
            $query->where(function (Builder $builder) use ($search, $like): void {
                $builder
                    ->where('name', $like, "%{$search}%")
                    ->orWhere('sku', $like, "%{$search}%")
                    ->orWhere('slug', $like, "%{$search}%");
            });
        }

        if (isset($filters['category_id'])) {
            $query->where('category_id', $filters['category_id']);
        }

        if (isset($filters['brand_id'])) {
            $query->where('brand_id', $filters['brand_id']);
        }

        if (array_key_exists('is_active', $filters)) {
            $query->where('is_active', $filters['is_active']);
        }

        if (array_key_exists('is_featured', $filters)) {
            $query->where('is_featured', $filters['is_featured']);
        }

        $sortBy = (string) $request->query('sort_by', '');
        $sortDir = strtolower((string) $request->query('sort_dir', 'asc')) === 'desc' ? 'desc' : 'asc';

        match ($sortBy) {
            'name' => $query->orderBy('name', $sortDir)->orderByDesc('id'),
            'sku' => $query->orderBy('sku', $sortDir)->orderByDesc('id'),
            'price' => $query->orderBy('price', $sortDir)->orderByDesc('id'),
            'stock_quantity' => $query->orderBy('stock_quantity', $sortDir)->orderByDesc('id'),
            'is_active' => $query->orderBy('is_active', $sortDir)->orderByDesc('id'),
            default => $query->latest('id'),
        };

        $paginator = $query->paginate($perPage);

        return ApiResponse::success([
            'items' => ProductResource::collection($paginator->items()),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ], 'Products retrieved');
    }

    public function show(Product $product): JsonResponse
    {
        $product->load(['category:id,name,slug', 'brand:id,name,slug', 'primaryImage']);

        return ApiResponse::success([
            'product' => new ProductResource($product),
        ], 'Product retrieved');
    }

    public function store(StoreProductRequest $request): JsonResponse
    {
        $product = $this->createProduct->execute($request->validated());

        return ApiResponse::success([
            'product' => new ProductResource($product),
        ], 'Product created', 201);
    }

    public function update(UpdateProductRequest $request, Product $product): JsonResponse
    {
        $product = $this->updateProduct->execute($product, $request->validated());

        return ApiResponse::success([
            'product' => new ProductResource($product),
        ], 'Product updated');
    }

    public function destroy(Product $product): JsonResponse
    {
        $this->deleteProduct->execute($product);

        return ApiResponse::success(null, 'Product deleted');
    }
}
