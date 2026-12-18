<?php

namespace App\Actions\Catalog;

use App\Models\Catalog\Inventory;
use App\Models\Catalog\Product;
use App\Support\CatalogCache;
use App\Traits\GeneratesUniqueSlug;
use Illuminate\Support\Facades\DB;

/**
 * Creates a product along with its initial inventory record and refreshes catalog cache.
 */
class CreateProductAction
{
    use GeneratesUniqueSlug;

    /**
     * @param  array<string, mixed>  $data
     */
    public function execute(array $data): Product
    {
        $data['slug'] = $this->generateUniqueSlug(
            Product::class,
            (string) ($data['slug'] ?? $data['name']),
            'product'
        );
        $data['track_inventory'] = $data['track_inventory'] ?? true;
        $data['is_active'] = $data['is_active'] ?? true;
        $data['is_featured'] = $data['is_featured'] ?? false;
        $data['published_at'] = $data['published_at'] ?? now();

        $product = DB::transaction(function () use ($data): Product {
            $product = Product::query()->create($data);

            Inventory::query()->create([
                'product_id' => $product->id,
                'quantity' => $product->stock_quantity,
                'reserved_quantity' => 0,
                'low_stock_threshold' => 5,
                'warehouse' => 'main',
            ]);

            return $product;
        });

        CatalogCache::bust();

        return $product->load(['category:id,name,slug', 'brand:id,name,slug', 'primaryImage']);
    }
}
