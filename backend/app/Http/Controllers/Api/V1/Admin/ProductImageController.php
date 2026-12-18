<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\Storefront\ProductResource;
use App\Models\Catalog\Product;
use App\Models\Catalog\ProductImage;
use App\Rules\SafePublicMediaUrl;
use App\Services\CloudinaryService;
use App\Support\ApiResponse;
use App\Support\CatalogCache;
use App\Support\PublicDiskMedia;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ProductImageController extends Controller
{
    public function __construct(private readonly CloudinaryService $cloudinary) {}

    public function store(Request $request, Product $product): JsonResponse
    {
        $data = $request->validate([
            'path' => ['nullable', 'required_without:url', 'string', 'max:2048', new SafePublicMediaUrl],
            'url' => ['nullable', 'required_without:path', 'string', 'max:2048', new SafePublicMediaUrl],
            'cloudinary_public_id' => ['nullable', 'string', 'max:255'],
            'alt_text' => ['nullable', 'string', 'max:255'],
            'is_primary' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ]);

        $path = $data['path'] ?? $data['url'];
        $url = $data['url'] ?? (filter_var($path, FILTER_VALIDATE_URL) ? $path : null);
        $publicId = $data['cloudinary_public_id']
            ?? ($url ? $this->cloudinary->extractPublicIdFromUrl($url) : null);

        $isPrimary = array_key_exists('is_primary', $data)
            ? (bool) $data['is_primary']
            : ! $product->images()->exists();

        $image = DB::transaction(function () use ($product, $data, $isPrimary, $path, $url, $publicId) {
            if ($isPrimary) {
                $product->images()->update(['is_primary' => false]);
            }

            return $product->images()->create([
                'path' => $path,
                'url' => $url,
                'cloudinary_public_id' => $publicId,
                'alt_text' => $data['alt_text'] ?? null,
                'sort_order' => $data['sort_order'] ?? (($product->images()->max('sort_order') ?? -1) + 1),
                'is_primary' => $isPrimary,
            ]);
        });

        $product->load(['category:id,name,slug', 'brand:id,name,slug', 'primaryImage', 'images']);

        CatalogCache::bust();

        return ApiResponse::success([
            'image' => [
                'id' => $image->id,
                'path' => $image->url ?: $image->path,
                'url' => $image->url ?: $image->path,
                'alt_text' => $image->alt_text,
                'is_primary' => $image->is_primary,
                'sort_order' => $image->sort_order,
            ],
            'product' => new ProductResource($product),
        ], 'Product image attached', 201);
    }

    public function destroy(Product $product, ProductImage $image): JsonResponse
    {
        if ($image->product_id !== $product->id) {
            abort(404);
        }

        $wasPrimary = $image->is_primary;
        $publicId = $image->cloudinary_public_id
            ?: $this->cloudinary->extractPublicIdFromUrl($image->url ?: $image->path);

        if ($publicId !== null && ! $this->cloudinary->destroy($publicId)) {
            abort(502, 'Cloudinary image deletion failed; the image was not deleted.');
        }
        PublicDiskMedia::deleteIfLocal($image->url ?: $image->path);

        $image->delete();

        if ($wasPrimary) {
            $next = $product->images()->orderBy('sort_order')->orderBy('id')->first();
            if ($next) {
                $next->update(['is_primary' => true]);
            }
        }

        $product->load(['category:id,name,slug', 'brand:id,name,slug', 'primaryImage', 'images']);

        CatalogCache::bust();

        return ApiResponse::success([
            'product' => new ProductResource($product),
        ], 'Product image deleted');
    }
}
