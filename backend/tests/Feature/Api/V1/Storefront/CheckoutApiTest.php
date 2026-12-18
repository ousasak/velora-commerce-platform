<?php

namespace Tests\Feature\Api\V1\Storefront;

use App\Enums\Order\OrderStatus;
use App\Enums\Order\PaymentStatus;
use App\Models\Auth\Role;
use App\Models\Auth\User;
use App\Models\Catalog\Inventory;
use App\Models\Catalog\Product;
use App\Models\Catalog\ProductVariant;
use App\Models\Order\Order;
use App\Models\Site\Setting;
use App\Services\Auth\AuthService;
use App\Support\CambodiaProvinces;
use Database\Seeders\Core\RolePermissionSeeder;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\Cache;
use PHPOpenSourceSaver\JWTAuth\Facades\JWTAuth;
use Tests\TestCase;

class CheckoutApiTest extends TestCase
{
    use DatabaseMigrations;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_guest_checkout_creates_order_snapshots_decrements_stock_and_protects_order_retrieval(): void
    {
        [$product, $variant, $inventory] = $this->createProductWithVariant(price: 20.00, stock: 5);

        $response = $this->postJson('/api/v1/checkout', [
            'idempotency_key' => 'guest-order-001',
            'customer' => [
                'name' => 'Sophea Chan',
                'email' => 'sophea@example.com',
                'phone' => '012345678',
            ],
            'shipping_address' => [
                'province_code' => 'PP',
                'district' => 'Chamkar Mon',
                'commune' => 'Tonle Bassac',
                'address_line' => 'House 12, Street 271',
                'delivery_note' => 'Call on arrival',
            ],
            'shipping_method' => 'standard',
            'items' => [
                [
                    'product_id' => $product->id,
                    'variant_id' => $variant->id,
                    'quantity' => 2,
                    // Untrusted client prices/totals must be ignored:
                    'price' => 0.01,
                    'unit_price' => 0.01,
                ],
            ],
            'subtotal' => 0.02,
            'grand_total' => 0.02,
        ])->assertCreated();

        $orderNumber = (string) $response->json('data.order.order_number');
        $guestToken = (string) $response->json('data.guest_access_token');

        $this->assertNotEmpty($orderNumber);
        $this->assertNotEmpty($guestToken);

        // 2 * $20.00 = $40.00 (< $50 threshold), Phnom Penh standard = $1.50 => $41.50
        $response
            ->assertJsonPath('data.order.subtotal', 40)
            ->assertJsonPath('data.order.shipping_total', 1.5)
            ->assertJsonPath('data.order.discount_total', 0)
            ->assertJsonPath('data.order.grand_total', 41.5)
            ->assertJsonPath('data.order.status', OrderStatus::Pending->value)
            ->assertJsonPath('data.order.payment_status', PaymentStatus::Pending->value)
            ->assertJsonPath('data.order.items.0.product_variant_id', $variant->id)
            ->assertJsonPath('data.order.items.0.variant_name', '30ml')
            ->assertJsonPath('data.order.items.0.unit_price', 20)
            ->assertJsonPath('data.order.items.0.total_price', 40)
            ->assertJsonPath('data.order.payments.0.status', PaymentStatus::Pending->value);

        // Stock decremented from 5 to 3
        $this->assertSame(3, $inventory->fresh()->quantity);
        $this->assertSame(3, $variant->fresh()->stock_quantity);
        $this->assertSame(3, $product->fresh()->stock_quantity);

        // Idempotent duplicate submit returns same order without deducting stock again
        $this->postJson('/api/v1/checkout', [
            'idempotency_key' => 'guest-order-001',
            'customer' => [
                'name' => 'Sophea Chan',
                'email' => 'sophea@example.com',
                'phone' => '012345678',
            ],
            'shipping_address' => [
                'province_code' => 'PP',
                'district' => 'Chamkar Mon',
                'address_line' => 'House 12, Street 271',
            ],
            'shipping_method' => 'standard',
            'items' => [
                [
                    'product_id' => $product->id,
                    'variant_id' => $variant->id,
                    'quantity' => 2,
                ],
            ],
        ])->assertOk()->assertJsonPath('data.order.order_number', $orderNumber);

        $this->assertSame(1, Order::query()->count());
        $this->assertSame(3, $inventory->fresh()->quantity);

        // Guest order retrieval without token or wrong token is rejected (404)
        $this->getJson("/api/v1/checkout/orders/{$orderNumber}")->assertNotFound();
        $this->getJson("/api/v1/checkout/orders/{$orderNumber}?token=invalid-token")->assertNotFound();

        // Guest order retrieval with valid opaque token succeeds
        $this->getJson("/api/v1/checkout/orders/{$orderNumber}?token={$guestToken}")
            ->assertOk()
            ->assertJsonPath('data.order.order_number', $orderNumber)
            ->assertJsonPath('data.order.grand_total', 41.5);
    }

    public function test_authenticated_checkout_assigns_owner_and_protects_order_from_other_users(): void
    {
        $customerRole = Role::query()->where('slug', 'customer')->firstOrFail();
        $buyer = User::factory()->create([
            'name' => 'Member Buyer',
            'email' => 'buyer@example.com',
            'phone' => '011223344',
            'is_active' => true,
        ]);
        $buyer->roles()->attach($customerRole);

        $otherUser = User::factory()->create(['is_active' => true]);
        $otherUser->roles()->attach($customerRole);

        $buyerToken = app(AuthService::class)->issuePortalToken($buyer, 'store');
        $otherToken = app(AuthService::class)->issuePortalToken($otherUser, 'store');

        [$product, $variant] = $this->createProductWithVariant(price: 30.00, stock: 5);

        $res = $this->withToken($buyerToken)
            ->postJson('/api/v1/checkout', [
                'user_id' => $otherUser->id, // Must be ignored
                'shipping_address' => [
                    'province_code' => 'SRP',
                    'district' => 'Siem Reap',
                    'address_line' => 'Pub Street Area',
                ],
                'items' => [
                    [
                        'product_id' => $product->id,
                        'variant_id' => $variant->id,
                        'quantity' => 2,
                    ],
                ],
            ])->assertCreated();

        // 2 * $30 = $60 >= $50 threshold => free shipping!
        $res->assertJsonPath('data.order.user_id', $buyer->id)
            ->assertJsonPath('data.order.shipping_total', 0)
            ->assertJsonPath('data.order.grand_total', 60)
            ->assertJsonMissingPath('data.guest_access_token');

        $orderNumber = (string) $res->json('data.order.order_number');

        // Owner can view it; guest and other customer get 404
        $this->withToken($buyerToken)
            ->getJson("/api/v1/checkout/orders/{$orderNumber}")
            ->assertOk()
            ->assertJsonPath('data.order.user_id', $buyer->id);

        $this->flushHeaders();
        auth('api')->forgetUser();
        JWTAuth::unsetToken();
        $this->getJson("/api/v1/checkout/orders/{$orderNumber}")->assertNotFound();

        $this->flushHeaders();
        auth('api')->forgetUser();
        JWTAuth::unsetToken();
        $this->withToken($otherToken)
            ->getJson("/api/v1/checkout/orders/{$orderNumber}")
            ->assertNotFound();
    }

    public function test_insufficient_stock_and_invalid_items_roll_back_all_deductions(): void
    {
        [$p1, $v1, $inv1] = $this->createProductWithVariant(price: 15.00, stock: 5, suffix: 'A');
        [$p2, $v2, $inv2] = $this->createProductWithVariant(price: 25.00, stock: 1, suffix: 'B');

        // Item 2 requests 2 units when only 1 exists -> entire transaction rolls back
        $this->postJson('/api/v1/checkout', [
            'customer' => [
                'name' => 'Guest',
                'email' => 'guest@example.com',
                'phone' => '012999888',
            ],
            'shipping_address' => [
                'province_code' => 'PP',
                'district' => 'Daun Penh',
                'address_line' => 'Street 19',
            ],
            'items' => [
                ['product_id' => $p1->id, 'variant_id' => $v1->id, 'quantity' => 2],
                ['product_id' => $p2->id, 'variant_id' => $v2->id, 'quantity' => 2],
            ],
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['items.1.quantity']);

        $this->assertSame(0, Order::query()->count());
        $this->assertSame(5, $inv1->fresh()->quantity);
        $this->assertSame(1, $inv2->fresh()->quantity);

        // Duplicate item lines summing > stock are rejected
        $this->postJson('/api/v1/checkout', [
            'customer' => [
                'name' => 'Guest',
                'email' => 'guest@example.com',
                'phone' => '012999888',
            ],
            'shipping_address' => [
                'province_code' => 'PP',
                'district' => 'Daun Penh',
                'address_line' => 'Street 19',
            ],
            'items' => [
                ['product_id' => $p2->id, 'variant_id' => $v2->id, 'quantity' => 1],
                ['product_id' => $p2->id, 'variant_id' => $v2->id, 'quantity' => 1],
            ],
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['items.0.quantity']);

        // Mismatched variant belonging to another product -> 422
        $this->postJson('/api/v1/checkout', [
            'customer' => [
                'name' => 'Guest',
                'email' => 'guest@example.com',
                'phone' => '012999888',
            ],
            'shipping_address' => [
                'province_code' => 'PP',
                'district' => 'Daun Penh',
                'address_line' => 'Street 19',
            ],
            'items' => [
                ['product_id' => $p1->id, 'variant_id' => $v2->id, 'quantity' => 1],
            ],
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['items.0.variant_id']);

        // Inactive product & inactive variant -> 422
        $v1->update(['is_active' => false]);
        $this->postJson('/api/v1/checkout', [
            'customer' => [
                'name' => 'Guest',
                'email' => 'guest@example.com',
                'phone' => '012999888',
            ],
            'shipping_address' => [
                'province_code' => 'PP',
                'district' => 'Daun Penh',
                'address_line' => 'Street 19',
            ],
            'items' => [
                ['product_id' => $p1->id, 'variant_id' => $v1->id, 'quantity' => 1],
            ],
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['items.0.variant_id']);

        $p1->update(['is_active' => false]);
        $this->postJson('/api/v1/checkout', [
            'customer' => [
                'name' => 'Guest',
                'email' => 'guest@example.com',
                'phone' => '012999888',
            ],
            'shipping_address' => [
                'province_code' => 'PP',
                'district' => 'Daun Penh',
                'address_line' => 'Street 19',
            ],
            'items' => [
                ['product_id' => $p1->id, 'variant_id' => $v1->id, 'quantity' => 1],
            ],
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['items.0.product_id']);
    }

    public function test_cambodia_provinces_shipping_rates_and_methods_are_enforced(): void
    {
        $this->getJson('/api/v1/checkout/options')
            ->assertOk()
            ->assertJsonCount(25, 'data.provinces');

        [$product, $variant] = $this->createProductWithVariant(price: 20.00, stock: 50);

        // Invalid province code & invalid shipping method -> 422
        $this->postJson('/api/v1/checkout', [
            'customer' => ['name' => 'Test', 'email' => 'a@b.com', 'phone' => '01234567'],
            'shipping_address' => [
                'province_code' => 'XX',
                'district' => 'Unknown',
                'address_line' => 'Street 1',
            ],
            'shipping_method' => 'drone',
            'items' => [['product_id' => $product->id, 'variant_id' => $variant->id, 'quantity' => 1]],
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['shipping_address.province_code', 'shipping_method']);

        // Configure custom shipping settings in DB
        Setting::query()->updateOrCreate(['key' => 'shipping_province_rate'], ['group' => 'checkout', 'value' => '3.25', 'type' => 'number']);
        Setting::query()->updateOrCreate(['key' => 'free_shipping_threshold'], ['group' => 'checkout', 'value' => '60', 'type' => 'number']);

        // Verify all 25 codes are valid & province rate ($3.25) applies below $60
        $this->assertCount(25, CambodiaProvinces::all());
        $this->postJson('/api/v1/checkout', [
            'customer' => ['name' => 'Test', 'email' => 'prov@example.com', 'phone' => '01234567'],
            'shipping_address' => [
                'province_code' => 'BTB',
                'district' => 'Battambang',
                'address_line' => 'Street 2',
            ],
            'shipping_method' => 'standard',
            'items' => [['product_id' => $product->id, 'variant_id' => $variant->id, 'quantity' => 2]],
        ])
            ->assertCreated()
            ->assertJsonPath('data.order.shipping_total', 3.25)
            ->assertJsonPath('data.order.grand_total', 43.25);

        // Express shipping adds surcharge ($1.50) even when >= threshold
        $this->postJson('/api/v1/checkout', [
            'customer' => ['name' => 'Test', 'email' => 'exp@example.com', 'phone' => '01234567'],
            'shipping_address' => [
                'province_code' => 'PP',
                'district' => 'Tuol Kork',
                'address_line' => 'Street 315',
            ],
            'shipping_method' => 'express',
            'items' => [['product_id' => $product->id, 'variant_id' => $variant->id, 'quantity' => 3]],
        ])
            ->assertCreated()
            ->assertJsonPath('data.order.shipping_total', 3)
            ->assertJsonPath('data.order.grand_total', 63);
    }

    /**
     * @return array{0: Product, 1: ProductVariant, 2: Inventory}
     */
    private function createProductWithVariant(float $price, int $stock, string $suffix = '1'): array
    {
        $product = Product::query()->create([
            'name' => "Glow Serum {$suffix}",
            'slug' => "glow-serum-{$suffix}-".uniqid(),
            'sku' => "GLW-{$suffix}-".uniqid(),
            'price' => $price,
            'stock_quantity' => $stock,
            'track_inventory' => true,
            'is_active' => true,
            'published_at' => now(),
        ]);

        $variant = ProductVariant::query()->create([
            'product_id' => $product->id,
            'sku' => "GLW-VAR-{$suffix}-".uniqid(),
            'name' => '30ml',
            'price' => $price,
            'stock_quantity' => $stock,
            'is_active' => true,
            'attribute_data' => ['volume' => '30ml'],
        ]);

        $inventory = Inventory::query()->create([
            'product_id' => $product->id,
            'product_variant_id' => $variant->id,
            'quantity' => $stock,
            'reserved_quantity' => 0,
            'low_stock_threshold' => 5,
            'warehouse' => 'main',
        ]);

        return [$product, $variant, $inventory];
    }
}
