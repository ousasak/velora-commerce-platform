<?php

namespace App\Actions\Catalog;

use App\Models\Catalog\Product;
use App\Services\CloudinaryService;
use App\Support\CatalogCache;
use App\Support\PublicDiskMedia;
use Illuminate\Support\Facades\DB;

/**
 * Removes Cloudinary assets, deletes product image records and product, and busts catalog cache.
 */
class DeleteProductAction
{
    public function __construct(private readonly CloudinaryService $cloudinary) {}

    public function execute(Product $product): void
    {
        $product->load('images');

        foreach ($product->images as $image) {
            $publicId = $image->cloudinary_public_id
                ?: $this->cloudinary->extractPublicIdFromUrl($image->url ?: $image->path);

            if ($publicId !== null && ! $this->cloudinary->destroy($publicId)) {
                abort(502, 'Cloudinary image deletion failed; the product was not deleted.');
            }

            PublicDiskMedia::deleteIfLocal($image->url ?: $image->path);
        }

        DB::transaction(function () use ($product): void {
            $product->images()->delete();
            $product->delete();
        });

        CatalogCache::bust();
    }
}
