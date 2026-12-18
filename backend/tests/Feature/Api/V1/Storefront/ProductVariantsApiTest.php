<?php

namespace Tests\Feature\Api\V1\Storefront;

use App\Models\Catalog\Brand;
use App\Models\Catalog\Category;
use App\Models\Catalog\Inventory;
use App\Models\Catalog\Product;
use App\Models\Catalog\ProductVariant;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class ProductVariantsApiTest extends TestCase
{
    use DatabaseMigrations;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
    }

    public function test_product_detail_and_listing_return_active_variants_and_exclude_inactive_variants(): void
    {
        $category = Category::query()->create([
            'name' => 'Skincare',
            'slug' => 'skincare',
            'is_active' => true,
        ]);

        $brand = Brand::query()->create([
            'name' => 'Velora Glow',
            'slug' => 'velora-glow',
            'is_active' => true,
        ]);

        $product = Product::query()->create([
            'category_id' => $category->id,
            'brand_id' => $brand->id,
            'name' => 'Hydrating Serum',
            'slug' => 'hydrating-serum',
            'sku' => 'SERUM-BASE',
            'price' => 15.00,
            'compare_at_price' => 18.00,
            'stock_quantity' => 0,
            'is_active' => true,
            'published_at' => now(),
        ]);

        $v30 = ProductVariant::query()->create([
            'product_id' => $product->id,
            'sku' => 'SERUM-30ML',
            'name' => '30ml',
            'price' => 15.00,
            'compare_at_price' => 18.00,
            'stock_quantity' => 25,
            'is_active' => true,
            'attribute_data' => ['volume' => '30ml'],
        ]);

        Inventory::query()->create([
            'product_id' => $product->id,
            'product_variant_id' => $v30->id,
            'quantity' => 25,
            'reserved_quantity' => 3,
            'low_stock_threshold' => 5,
            'warehouse' => 'main',
        ]);

        $v50 = ProductVariant::query()->create([
            'product_id' => $product->id,
            'sku' => 'SERUM-50ML',
            'name' => '50ml',
            'price' => null,
            'compare_at_price' => null,
            'stock_quantity' => 12,
            'is_active' => true,
            'attribute_data' => ['volume' => '50ml'],
        ]);

        Inventory::query()->create([
            'product_id' => $product->id,
            'product_variant_id' => $v50->id,
            'quantity' => 12,
            'reserved_quantity' => 0,
            'low_stock_threshold' => 4,
            'warehouse' => 'main',
        ]);

        $inactive = ProductVariant::query()->create([
            'product_id' => $product->id,
            'sku' => 'SERUM-INACTIVE',
            'name' => '200ml',
            'price' => 55.00,
            'stock_quantity' => 99,
            'is_active' => false,
            'attribute_data' => ['volume' => '200ml'],
        ]);

        Inventory::query()->create([
            'product_id' => $product->id,
            'product_variant_id' => $inactive->id,
            'quantity' => 99,
            'reserved_quantity' => 0,
            'low_stock_threshold' => 5,
            'warehouse' => 'main',
        ]);

        $detail = $this->getJson('/api/v1/catalog/products/hydrating-serum')
            ->assertOk()
            ->assertJsonCount(2, 'data.product.variants')
            ->assertJsonPath('data.product.stock_quantity', 34)
            ->assertJsonPath('data.product.variants.0.sku', 'SERUM-30ML')
            ->assertJsonPath('data.product.variants.0.price', 15)
            ->assertJsonPath('data.product.variants.0.compare_at_price', 18)
            ->assertJsonPath('data.product.variants.0.stock_quantity', 22)
            ->assertJsonPath('data.product.variants.0.attribute_data.volume', '30ml')
            ->assertJsonPath('data.product.variants.1.sku', 'SERUM-50ML')
            ->assertJsonPath('data.product.variants.1.price', 15)
            ->assertJsonPath('data.product.variants.1.stock_quantity', 12)
            ->assertJsonPath('data.product.variants.1.low_stock_threshold', 4);

        $skus = collect($detail->json('data.product.variants'))->pluck('sku')->all();
        $this->assertNotContains('SERUM-INACTIVE', $skus);

        $this->getJson('/api/v1/catalog/products')
            ->assertOk()
            ->assertJsonCount(2, 'data.items.0.variants')
            ->assertJsonPath('data.items.0.variants.0.sku', 'SERUM-30ML')
            ->assertJsonPath('data.items.0.variants.0.stock_quantity', 22);
    }

    public function test_product_without_variants_and_oversold_reserved_inventory_are_handled_safely(): void
    {
        $product = Product::query()->create([
            'name' => 'Gentle Cleanser',
            'slug' => 'gentle-cleanser',
            'sku' => 'CLN-001',
            'price' => 16.00,
            'stock_quantity' => 10,
            'is_active' => true,
            'published_at' => now(),
        ]);

        Inventory::query()->create([
            'product_id' => $product->id,
            'product_variant_id' => null,
            'quantity' => 5,
            'reserved_quantity' => 8,
            'low_stock_threshold' => 3,
            'warehouse' => 'main',
        ]);

        $this->getJson('/api/v1/catalog/products/gentle-cleanser')
            ->assertOk()
            ->assertJsonPath('data.product.variants', [])
            ->assertJsonPath('data.product.stock_quantity', 0)
            ->assertJsonPath('data.product.low_stock_threshold', 3);
    }

    public function test_product_listing_avoids_n_plus_one_queries_across_multiple_products_and_variants(): void
    {
        for ($i = 1; $i <= 6; $i++) {
            $product = Product::query()->create([
                'name' => "Beauty Item {$i}",
                'slug' => "beauty-item-{$i}",
                'sku' => "BTY-{$i}",
                'price' => 20 + $i,
                'stock_quantity' => 20,
                'is_active' => true,
                'published_at' => now()->subMinutes($i),
            ]);

            for ($v = 1; $v <= 3; $v++) {
                $variant = ProductVariant::query()->create([
                    'product_id' => $product->id,
                    'sku' => "BTY-{$i}-V{$v}",
                    'name' => "{$v}0ml",
                    'price' => 20 + $v,
                    'stock_quantity' => 10,
                    'is_active' => true,
                    'attribute_data' => ['volume' => "{$v}0ml"],
                ]);

                Inventory::query()->create([
                    'product_id' => $product->id,
                    'product_variant_id' => $variant->id,
                    'quantity' => 10,
                    'reserved_quantity' => 0,
                    'low_stock_threshold' => 5,
                    'warehouse' => 'main',
                ]);
            }
        }

        DB::enableQueryLog();
        $this->getJson('/api/v1/catalog/products?per_page=10')->assertOk();
        $queries = DB::getQueryLog();
        DB::disableQueryLog();

        // Expect bounded eager-load queries (count, products, categories, brands, primaryImage, baseInventory, activeVariants, variant inventories), not 6*3 N+1 queries.
        $this->assertLessThanOrEqual(12, count($queries));
    }
}
