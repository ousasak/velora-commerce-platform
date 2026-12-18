<?php

namespace Tests\Feature\Catalog;

use App\Models\Catalog\Brand;
use App\Models\Catalog\Category;
use App\Models\Catalog\Inventory;
use App\Models\Catalog\Product;
use App\Models\Catalog\ProductImage;
use App\Models\Catalog\ProductVariant;
use Database\Seeders\Catalog\BeautyCatalogSeeder;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Tests\TestCase;

class BeautyCatalogSeederTest extends TestCase
{
    use DatabaseMigrations;

    public function test_beauty_catalog_seeder_populates_categories_brands_products_variants_and_is_idempotent(): void
    {
        $this->seed(BeautyCatalogSeeder::class);
        $this->seed(BeautyCatalogSeeder::class);

        $this->assertSame(5, Category::query()->count());
        $this->assertSame(4, Brand::query()->count());
        $this->assertSame(14, Product::query()->count());
        $this->assertSame(31, ProductVariant::query()->count());
        $this->assertSame(31, Inventory::query()->count());
        $this->assertSame(14, ProductImage::query()->count());

        $this->assertDatabaseHas('categories', ['slug' => 'skincare', 'name' => 'Skincare']);
        $this->assertDatabaseHas('categories', ['slug' => 'cosmetics', 'name' => 'Cosmetics']);
        $this->assertDatabaseHas('categories', ['slug' => 'perfume', 'name' => 'Perfume']);
        $this->assertDatabaseHas('products', [
            'slug' => 'velora-lumiere-eau-de-parfum',
            'sku' => 'VLR-BTY-0001',
        ]);
        $this->assertDatabaseHas('product_variants', [
            'sku' => 'VLR-BTY-0001-V1',
            'name' => '30ml',
        ]);
    }
}
