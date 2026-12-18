<?php

namespace Tests\Feature\Api\V1\Storefront;

use App\Models\Auth\Role;
use App\Models\Auth\User;
use App\Models\Catalog\Inventory;
use App\Models\Catalog\Product;
use App\Models\Catalog\ProductVariant;
use App\Models\Order\Coupon;
use App\Services\Auth\AuthService;
use Database\Seeders\Core\RolePermissionSeeder;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class CouponEngineTest extends TestCase
{
    use DatabaseMigrations;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_percentage_and_fixed_coupons_validate_and_apply_caps(): void
    {
        [$product, $variant] = $this->createItem(price: 40.00, stock: 20);

        Coupon::query()->create([
            'code' => 'BEAUTY10',
            'name' => '10% Off',
            'type' => 'percentage',
            'value' => 10,
            'min_order_amount' => 30,
            'max_discount_amount' => 10,
            'is_active' => true,
        ]);

        Coupon::query()->create([
            'code' => 'BIGFIX',
            'name' => 'Fixed $100 Off',
            'type' => 'fixed',
            'value' => 100,
            'is_active' => true,
        ]);

        // 2 * $40 = $80 -> 10% = $8
        $this->postJson('/api/v1/coupons/validate', [
            'code' => 'beauty10',
            'items' => [['product_id' => $product->id, 'variant_id' => $variant->id, 'quantity' => 2]],
        ])
            ->assertOk()
            ->assertJsonPath('data.valid', true)
            ->assertJsonPath('data.coupon.code', 'BEAUTY10')
            ->assertJsonPath('data.discount.amount_usd', 8);

        // 4 * $40 = $160 -> 10% = $16, capped at max_discount_amount = $10
        $this->postJson('/api/v1/coupons/validate', [
            'code' => 'BEAUTY10',
            'items' => [['product_id' => $product->id, 'variant_id' => $variant->id, 'quantity' => 4]],
        ])
            ->assertOk()
            ->assertJsonPath('data.discount.amount_usd', 10);

        // Fixed $100 off on $40 subtotal is clamped to $40 (never negative)
        $this->postJson('/api/v1/coupons/validate', [
            'code' => 'BIGFIX',
            'items' => [['product_id' => $product->id, 'variant_id' => $variant->id, 'quantity' => 1]],
        ])
            ->assertOk()
            ->assertJsonPath('data.discount.amount_usd', 40);
    }

    public function test_invalid_expired_future_and_min_order_coupons_are_rejected(): void
    {
        [$product, $variant] = $this->createItem(price: 20.00, stock: 10);

        Coupon::query()->create([
            'code' => 'EXPIRED',
            'name' => 'Expired',
            'type' => 'fixed',
            'value' => 5,
            'is_active' => true,
            'ends_at' => now()->subMinute(),
        ]);

        Coupon::query()->create([
            'code' => 'FUTURE',
            'name' => 'Future',
            'type' => 'fixed',
            'value' => 5,
            'is_active' => true,
            'starts_at' => now()->addDay(),
        ]);

        Coupon::query()->create([
            'code' => 'MIN50',
            'name' => 'Min 50',
            'type' => 'fixed',
            'value' => 5,
            'min_order_amount' => 50,
            'is_active' => true,
        ]);

        $items = [['product_id' => $product->id, 'variant_id' => $variant->id, 'quantity' => 1]];

        $this->postJson('/api/v1/coupons/validate', ['code' => 'NOPE', 'items' => $items])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['code']);

        $this->postJson('/api/v1/coupons/validate', ['code' => 'EXPIRED', 'items' => $items])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['code']);

        $this->postJson('/api/v1/coupons/validate', ['code' => 'FUTURE', 'items' => $items])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['code']);

        $this->postJson('/api/v1/coupons/validate', ['code' => 'MIN50', 'items' => $items])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['code']);
    }

    public function test_usage_limits_per_user_limits_and_failed_checkout_do_not_consume_coupon(): void
    {
        [$product, $variant] = $this->createItem(price: 30.00, stock: 2);

        $coupon = Coupon::query()->create([
            'code' => 'ONCE',
            'name' => 'Once Per User',
            'type' => 'fixed',
            'value' => 5,
            'usage_limit' => 2,
            'per_user_limit' => 1,
            'is_active' => true,
        ]);

        // Failed checkout (qty 5 > stock 2) must NOT increment usage_count
        $this->postJson('/api/v1/checkout', [
            'customer' => ['name' => 'Guest', 'email' => 'g1@example.com', 'phone' => '01234567'],
            'shipping_address' => ['province_code' => 'PP', 'district' => 'D', 'address_line' => 'L'],
            'coupon_code' => 'ONCE',
            'items' => [['product_id' => $product->id, 'variant_id' => $variant->id, 'quantity' => 5]],
        ])->assertUnprocessable();

        $this->assertSame(0, $coupon->fresh()->usage_count);

        // Successful authenticated checkout increments usage_count and blocks second use by same user
        $customerRole = Role::query()->where('slug', 'customer')->firstOrFail();
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach($customerRole);
        $token = app(AuthService::class)->issuePortalToken($user, 'store');

        $this->withToken($token)
            ->postJson('/api/v1/checkout', [
                'shipping_address' => ['province_code' => 'PP', 'district' => 'D', 'address_line' => 'L'],
                'coupon_code' => 'ONCE',
                'items' => [['product_id' => $product->id, 'variant_id' => $variant->id, 'quantity' => 1]],
            ])
            ->assertCreated()
            ->assertJsonPath('data.order.discount_total', 5)
            ->assertJsonPath('data.order.shipping_total', 1.5)
            ->assertJsonPath('data.order.grand_total', 26.5);

        $this->assertSame(1, $coupon->fresh()->usage_count);

        $this->withToken($token)
            ->postJson('/api/v1/checkout', [
                'shipping_address' => ['province_code' => 'PP', 'district' => 'D', 'address_line' => 'L'],
                'coupon_code' => 'ONCE',
                'items' => [['product_id' => $product->id, 'variant_id' => $variant->id, 'quantity' => 1]],
            ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['coupon_code']);
    }

    /**
     * @return array{0: Product, 1: ProductVariant}
     */
    private function createItem(float $price, int $stock): array
    {
        $product = Product::query()->create([
            'name' => 'Serum',
            'slug' => 'serum-'.uniqid(),
            'sku' => 'SRM-'.uniqid(),
            'price' => $price,
            'stock_quantity' => $stock,
            'track_inventory' => true,
            'is_active' => true,
            'published_at' => now(),
        ]);

        $variant = ProductVariant::query()->create([
            'product_id' => $product->id,
            'sku' => 'SRM-V-'.uniqid(),
            'name' => '30ml',
            'price' => $price,
            'stock_quantity' => $stock,
            'is_active' => true,
            'attribute_data' => ['volume' => '30ml'],
        ]);

        Inventory::query()->create([
            'product_id' => $product->id,
            'product_variant_id' => $variant->id,
            'quantity' => $stock,
            'reserved_quantity' => 0,
            'low_stock_threshold' => 5,
            'warehouse' => 'main',
        ]);

        return [$product, $variant];
    }
}
