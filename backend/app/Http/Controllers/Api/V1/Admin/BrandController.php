<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Actions\Catalog\DeleteBrandAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreBrandRequest;
use App\Http\Requests\Admin\UpdateBrandRequest;
use App\Http\Resources\Admin\BrandResource;
use App\Models\Catalog\Brand;
use App\Support\ApiResponse;
use App\Support\CatalogCache;
use App\Traits\GeneratesUniqueSlug;
use Illuminate\Http\JsonResponse;

class BrandController extends Controller
{
    use GeneratesUniqueSlug;

    public function __construct(
        private readonly DeleteBrandAction $deleteBrand,
    ) {}

    public function index(): JsonResponse
    {
        $brands = Brand::query()
            ->withCount('products')
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();

        return ApiResponse::success([
            'items' => BrandResource::collection($brands)->resolve(),
        ], 'Brands retrieved');
    }

    public function store(StoreBrandRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['slug'] = $this->generateUniqueSlug(Brand::class, $data['name'], 'brand');

        $brand = Brand::query()->create($data);
        CatalogCache::bust();

        return ApiResponse::success([
            'brand' => BrandResource::make($brand)->resolve(),
        ], 'Brand created', 201);
    }

    public function update(UpdateBrandRequest $request, Brand $brand): JsonResponse
    {
        $brand->update($request->validated());
        $brand->loadCount('products');
        CatalogCache::bust();

        return ApiResponse::success([
            'brand' => BrandResource::make($brand)->resolve(),
        ], 'Brand updated');
    }

    public function destroy(Brand $brand): JsonResponse
    {
        $this->deleteBrand->execute($brand);

        return ApiResponse::success(null, 'Brand deleted');
    }
}
