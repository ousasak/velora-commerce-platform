<?php

namespace App\Actions\Catalog;

use App\Models\Catalog\Brand;
use App\Models\Catalog\Product;
use App\Services\CloudinaryService;
use App\Support\CatalogCache;
use App\Support\PublicDiskMedia;
use Illuminate\Support\Facades\DB;

/**
 * Deletes a brand, removes its Cloudinary logo, and detaches related products atomically.
 */
class DeleteBrandAction
{
    public function __construct(private readonly CloudinaryService $cloudinary) {}

    public function execute(Brand $brand): void
    {
        if ($brand->logo_public_id && ! $this->cloudinary->destroy($brand->logo_public_id)) {
            abort(502, 'Cloudinary logo deletion failed; the brand was not deleted.');
        }

        PublicDiskMedia::deleteIfLocal($brand->logo_url);

        DB::transaction(function () use ($brand): void {
            Product::withTrashed()
                ->where('brand_id', $brand->id)
                ->update(['brand_id' => null]);

            $brand->delete();
        });

        CatalogCache::bust();
    }
}
