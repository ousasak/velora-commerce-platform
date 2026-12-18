<?php

namespace App\Actions\Catalog;

use App\Models\Catalog\Inventory;
use App\Models\Catalog\Product;
use App\Support\CatalogCache;
use App\Traits\GeneratesUniqueSlug;
use Illuminate\Support\Facades\DB;

/**
 * Updates a product, synchronizes its main inventory row, and refreshes catalog cache.
 */
class UpdateProductAction
{
    use GeneratesUniqueSlug;

    /**
     * @param  array<string, mixed>  $data
     */
    public function execute(Product $product, array $data): Product
    {
        if (array_key_exists('slug', $data) && filled($data['slug'])) {
            $data['slug'] = $this->generateUniqueSlug(
                Product::class,
                (string) $data['slug'],
                'product',
                $product->id
            );
        } elseif (array_key_exists('name', $data) && blank($product->slug)) {
            $data['slug'] = $this->generateUniqueSlug(
                Product::class,
                (string) $data['name'],
                'product',
                $product->id
            );
        }

        DB::transaction(function () use ($product, $data): void {
            $product->update($data);

            if (! array_key_exists('stock_quantity', $data)) {
                return;
            }

            $inventory = $product->inventory()->first();
            if ($inventory) {
                $inventory->update(['quantity' => $product->stock_quantity]);

                return;
            }

            Inventory::query()->create([
                'product_id' => $product->id,
                'quantity' => $product->stock_quantity,
                'reserved_quantity' => 0,
                'low_stock_threshold' => 5,
                'warehouse' => 'main',
            ]);
        });

        CatalogCache::bust();

        return $product->load(['category:id,name,slug', 'brand:id,name,slug', 'primaryImage']);
    }
}
