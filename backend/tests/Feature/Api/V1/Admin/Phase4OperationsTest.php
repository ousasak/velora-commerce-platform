<?php

namespace Tests\Feature\Api\V1\Admin;

use App\Enums\Order\OrderStatus;
use App\Enums\Order\PaymentStatus;
use App\Models\Auth\Role;
use App\Models\Auth\User;
use App\Models\Catalog\Category;
use App\Models\Catalog\Inventory;
use App\Models\Catalog\Product;
use App\Models\Catalog\ProductVariant;
use App\Models\Order\Coupon;
use App\Models\Order\Order;
use Database\Seeders\Core\RolePermissionSeeder;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class Phase4OperationsTest extends TestCase
{
    use DatabaseMigrations;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        $this->seed(RolePermissionSeeder::class);
        config()->set('services.telegram.enabled', false);
    }

    public function test_admin_category_crud_validation_and_product_safety(): void
    {
        $staff = $this->createUser('staff');
        $admin = $this->createUser('admin');

        $this->actingAs($staff, 'api')
            ->postJson('/api/v1/admin/categories', ['name' => 'Body Care'])
            ->assertForbidden();

        $created = $this->actingAs($admin, 'api')
            ->postJson('/api/v1/admin/categories', [
                'name' => 'Body Care',
                'slug' => 'body-care',
                'is_active' => true,
            ])
            ->assertCreated();

        $catId = (int) $created->json('data.category.id');

        // Duplicate slug rejected
        $this->actingAs($admin, 'api')
            ->postJson('/api/v1/admin/categories', [
                'name' => 'Duplicate Slug',
                'slug' => 'body-care',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['slug']);

        // Cannot be its own parent
        $this->actingAs($admin, 'api')
            ->putJson("/api/v1/admin/categories/{$catId}", [
                'parent_id' => $catId,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['parent_id']);

        // Link product -> delete blocked
        Product::query()->create([
            'category_id' => $catId,
            'name' => 'Body Lotion',
            'slug' => 'body-lotion-1',
            'sku' => 'BL-1',
            'price' => 15.00,
            'stock_quantity' => 5,
            'is_active' => true,
        ]);

        $this->actingAs($admin, 'api')
            ->deleteJson("/api/v1/admin/categories/{$catId}")
            ->assertStatus(422);

        // Separate empty category deletes cleanly
        $emptyCat = Category::query()->create([
            'name' => 'Temporary Category',
            'slug' => 'temporary-category',
            'is_active' => false,
        ]);

        $this->actingAs($admin, 'api')
            ->deleteJson("/api/v1/admin/categories/{$emptyCat->id}")
            ->assertOk();
    }

    public function test_admin_coupon_crud_validation_and_historical_order_integrity(): void
    {
        $staff = $this->createUser('staff');
        $admin = $this->createUser('admin');

        $this->actingAs($staff, 'api')
            ->postJson('/api/v1/admin/coupons', [
                'code' => 'NOPE',
                'name' => 'Forbidden',
                'type' => 'percent',
                'value' => 10,
            ])
            ->assertForbidden();

        // Percent > 100 rejected
        $this->actingAs($admin, 'api')
            ->postJson('/api/v1/admin/coupons', [
                'code' => 'OVER100',
                'name' => 'Invalid',
                'type' => 'percent',
                'value' => 120,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['value']);

        $created = $this->actingAs($admin, 'api')
            ->postJson('/api/v1/admin/coupons', [
                'code' => 'GLOW15',
                'name' => 'Glow Promo 15%',
                'type' => 'percent',
                'value' => 15,
                'min_order_amount' => 20,
                'usage_limit' => 50,
                'is_active' => true,
            ])
            ->assertCreated();

        $couponId = (int) $created->json('data.coupon.id');

        // Duplicate code rejected
        $this->actingAs($admin, 'api')
            ->postJson('/api/v1/admin/coupons', [
                'code' => 'glow15',
                'name' => 'Duplicate',
                'type' => 'fixed',
                'value' => 5,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['code']);

        // Checkout using GLOW15 preserves historical discount snapshot even if coupon later changes
        [$product, $variant] = $this->createProductWithVariant(price: 40.00, stock: 10);

        $checkout = $this->postJson('/api/v1/checkout', [
            'idempotency_key' => 'p4-coupon-hist-1',
            'customer' => [
                'name' => 'Sreyneang',
                'email' => 'srey@example.com',
                'phone' => '012111222',
            ],
            'shipping_address' => [
                'province_code' => 'PP',
                'district' => 'Chamkar Mon',
                'address_line' => 'St 271',
            ],
            'shipping_method' => 'standard',
            'coupon_code' => 'GLOW15',
            'items' => [
                ['product_id' => $product->id, 'variant_id' => $variant->id, 'quantity' => 1],
            ],
        ])->assertCreated();

        $orderId = (int) $checkout->json('data.order.id');
        $checkout->assertJsonPath('data.order.discount_total', 6); // 15% of 40

        // Updating coupon to 5% does NOT mutate historical order discount_total
        $this->actingAs($admin, 'api')
            ->putJson("/api/v1/admin/coupons/{$couponId}", [
                'value' => 5,
                'is_active' => false,
            ])
            ->assertOk();

        $this->assertSame('6.00', number_format((float) Order::query()->findOrFail($orderId)->discount_total, 2, '.', ''));

        // Deleting a coupon used by historical orders is blocked cleanly
        $this->actingAs($admin, 'api')
            ->deleteJson("/api/v1/admin/coupons/{$couponId}")
            ->assertStatus(422);
    }

    public function test_admin_inventory_adjustment_ledger_and_negative_stock_protection(): void
    {
        [$product, $variant, $inventory] = $this->createProductWithVariant(price: 22.00, stock: 8);
        $staff = $this->createUser('staff');
        $admin = $this->createUser('admin');

        $this->actingAs($staff, 'api')
            ->getJson('/api/v1/admin/inventory')
            ->assertOk();

        $this->actingAs($staff, 'api')
            ->postJson("/api/v1/admin/inventory/{$inventory->id}/adjust", [
                'type' => 'stock_in',
                'quantity' => 5,
                'reason' => 'Unauthorized',
            ])
            ->assertForbidden();

        // Stock out exceeding available quantity blocked cleanly
        $this->actingAs($admin, 'api')
            ->postJson("/api/v1/admin/inventory/{$inventory->id}/adjust", [
                'type' => 'stock_out',
                'quantity' => 20,
                'reason' => 'Too much removal',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['quantity']);

        // Valid stock in updates inventory, variant, product, and logs StockMovement + AdminActivityLog
        $this->actingAs($admin, 'api')
            ->postJson("/api/v1/admin/inventory/{$inventory->id}/adjust", [
                'type' => 'stock_in',
                'quantity' => 7,
                'low_stock_threshold' => 4,
                'reason' => 'New supplier shipment received',
            ])
            ->assertOk()
            ->assertJsonPath('data.inventory.quantity', 15)
            ->assertJsonPath('data.movement.quantity_before', 8)
            ->assertJsonPath('data.movement.quantity_delta', 7)
            ->assertJsonPath('data.movement.quantity_after', 15);

        $this->assertSame(15, $variant->fresh()->stock_quantity);
        $this->assertSame(15, $product->fresh()->stock_quantity);

        $this->actingAs($admin, 'api')
            ->getJson('/api/v1/admin/inventory/movements')
            ->assertOk()
            ->assertJsonCount(1, 'data.items');
    }

    public function test_admin_order_status_transitions_history_and_idempotent_stock_restoration(): void
    {
        [$product, $variant, $inventory] = $this->createProductWithVariant(price: 30.00, stock: 10);

        $checkout = $this->postJson('/api/v1/checkout', [
            'idempotency_key' => 'p4-order-flow-1',
            'customer' => [
                'name' => 'Vanna',
                'email' => 'vanna@example.com',
                'phone' => '012444555',
            ],
            'shipping_address' => [
                'province_code' => 'PP',
                'district' => 'Tuol Kork',
                'address_line' => 'St 289',
            ],
            'shipping_method' => 'standard',
            'items' => [
                ['product_id' => $product->id, 'variant_id' => $variant->id, 'quantity' => 3],
            ],
        ])->assertCreated();

        $orderId = (int) $checkout->json('data.order.id');
        $this->assertSame(7, $inventory->fresh()->quantity);

        $staff = $this->createUser('staff');
        $admin = $this->createUser('admin');

        // Payment status cannot be mutated directly via fulfillment order update
        $this->actingAs($admin, 'api')
            ->patchJson("/api/v1/admin/orders/{$orderId}", [
                'status' => OrderStatus::Confirmed->value,
                'payment_status' => PaymentStatus::Paid->value,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['payment_status']);

        // Invalid transition pending -> delivered rejected
        $this->actingAs($admin, 'api')
            ->patchJson("/api/v1/admin/orders/{$orderId}", [
                'status' => OrderStatus::Delivered->value,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['status']);

        // Staff can advance pending -> confirmed
        $this->actingAs($staff, 'api')
            ->patchJson("/api/v1/admin/orders/{$orderId}", [
                'status' => OrderStatus::Confirmed->value,
            ])
            ->assertOk()
            ->assertJsonPath('data.order.status', OrderStatus::Confirmed->value);

        // Staff cannot cancel orders (403)
        $this->actingAs($staff, 'api')
            ->patchJson("/api/v1/admin/orders/{$orderId}", [
                'status' => OrderStatus::Cancelled->value,
                'reason' => 'Staff trying to cancel',
            ])
            ->assertForbidden();

        // Admin cancel requires reason
        $this->actingAs($admin, 'api')
            ->patchJson("/api/v1/admin/orders/{$orderId}", [
                'status' => OrderStatus::Cancelled->value,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['reason']);

        // Admin cancels with reason -> restores stock back from 7 to 10 ONCE
        $this->actingAs($admin, 'api')
            ->patchJson("/api/v1/admin/orders/{$orderId}", [
                'status' => OrderStatus::Cancelled->value,
                'reason' => 'Customer requested cancellation before dispatch',
            ])
            ->assertOk()
            ->assertJsonPath('data.order.status', OrderStatus::Cancelled->value)
            ->assertJsonPath('data.order.payment_status', PaymentStatus::Pending->value);

        $this->assertSame(10, $inventory->fresh()->quantity);
        $this->assertSame(10, $variant->fresh()->stock_quantity);
        $this->assertNotNull(Order::query()->findOrFail($orderId)->stock_restored_at);

        // Terminal state cannot transition again or restore stock twice
        $this->actingAs($admin, 'api')
            ->patchJson("/api/v1/admin/orders/{$orderId}", [
                'status' => OrderStatus::Processing->value,
            ])
            ->assertStatus(422);

        $this->assertSame(10, $inventory->fresh()->quantity);
        $this->assertDatabaseHas('order_status_histories', [
            'order_id' => $orderId,
            'from_status' => OrderStatus::Confirmed->value,
            'to_status' => OrderStatus::Cancelled->value,
        ]);
        $this->assertDatabaseHas('stock_movements', [
            'order_id' => $orderId,
            'type' => 'order_cancel',
            'quantity_delta' => 3,
        ]);
    }

    /**
     * @return array{0: Product, 1: ProductVariant, 2: Inventory}
     */
    private function createProductWithVariant(float $price, int $stock): array
    {
        $suffix = uniqid();
        $product = Product::query()->create([
            'name' => "Velora Cream {$suffix}",
            'slug' => "velora-cream-{$suffix}",
            'sku' => "CRM-{$suffix}",
            'price' => $price,
            'stock_quantity' => $stock,
            'track_inventory' => true,
            'is_active' => true,
            'published_at' => now(),
        ]);

        $variant = ProductVariant::query()->create([
            'product_id' => $product->id,
            'sku' => "CRM-VAR-{$suffix}",
            'name' => '50ml',
            'price' => $price,
            'stock_quantity' => $stock,
            'is_active' => true,
            'attribute_data' => ['volume' => '50ml'],
        ]);

        $inventory = Inventory::query()->create([
            'product_id' => $product->id,
            'product_variant_id' => $variant->id,
            'quantity' => $stock,
            'reserved_quantity' => 0,
            'low_stock_threshold' => 2,
            'warehouse' => 'main',
        ]);

        return [$product, $variant, $inventory];
    }

    private function createUser(string $roleSlug): User
    {
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach(Role::query()->where('slug', $roleSlug)->firstOrFail());

        return $user;
    }
}
