<?php

namespace Tests\Feature\Catalog;

use App\Models\Catalog\Brand;
use App\Models\Catalog\Category;
use App\Models\Catalog\Inventory;
use App\Models\Catalog\Product;
use App\Models\Catalog\ProductAttribute;
use App\Models\Catalog\ProductVariant;
use App\Models\Catalog\Review;
use App\Models\Catalog\StockMovement;
use App\Models\Order\Coupon;
use App\Models\Order\Order;
use App\Models\Order\Payment;
use App\Services\Admin\DashboardOverviewService;
use Database\Seeders\Catalog\BeautyCatalogSeeder;
use Database\Seeders\LocalDevSeeder;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Tests\TestCase;

class PerfumeStoreSeederTest extends TestCase
{
    use DatabaseMigrations;

    public function test_perfume_store_seeders_populate_full_shop_and_are_idempotent(): void
    {
        $this->seed(LocalDevSeeder::class);
        $this->seed(LocalDevSeeder::class);

        $this->assertSame(6, Category::query()->count());
        $this->assertSame(6, Brand::query()->count());
        $this->assertSame(4, ProductAttribute::query()->count());
        $this->assertSame(24, Product::query()->count());
        $this->assertGreaterThanOrEqual(45, ProductVariant::query()->count());
        $this->assertSame(ProductVariant::query()->count(), Inventory::query()->count());
        $this->assertSame(5, Coupon::query()->count());
        $this->assertSame(64, Order::query()->count());
        $this->assertSame(64, Payment::query()->count());
        $this->assertSame(18, Review::query()->count());
        $this->assertGreaterThan(0, StockMovement::query()->count());

        $overview = app(DashboardOverviewService::class)->execute('30d');

        $this->assertGreaterThan(0, $overview['today']['orders_count']);
        $this->assertGreaterThan(0, $overview['today']['revenue']);
        $this->assertGreaterThan(0, $overview['kpis']['revenue']);
        $this->assertGreaterThan(0, $overview['kpis']['orders_count']);
        $this->assertNotNull($overview['kpis']['estimated_profit']);
        $this->assertSame(8, $overview['kpis']['total_customers']);
        $this->assertGreaterThan(0, $overview['attention']['pending_orders']);
        $this->assertGreaterThan(0, $overview['attention']['pending_payment_proofs']);
        $this->assertGreaterThan(0, $overview['attention']['low_stock_items']);
        $this->assertGreaterThan(0, $overview['attention']['out_of_stock_items']);
        $this->assertSame(3, $overview['attention']['pending_reviews']);
        $this->assertNotEmpty($overview['payment_method_breakdown']);
        $this->assertNotEmpty($overview['top_products']);
    }

    public function test_perfume_catalog_seeder_upgrades_existing_beauty_slugs_without_collision(): void
    {
        $this->seed(BeautyCatalogSeeder::class);
        $this->seed(LocalDevSeeder::class);

        $this->assertDatabaseHas('products', [
            'sku' => 'VLR-PRF-0001',
            'slug' => 'velora-lumiere-eau-de-parfum',
        ]);
        $this->assertSame(
            3,
            Product::query()->where('sku', 'VLR-PRF-0001')->firstOrFail()->variants()->count()
        );
    }
}
