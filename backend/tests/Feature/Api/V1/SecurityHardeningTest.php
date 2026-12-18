<?php

namespace Tests\Feature\Api\V1;

use App\Enums\Order\OrderStatus;
use App\Enums\Order\PaymentStatus;
use App\Models\Auth\Role;
use App\Models\Auth\User;
use App\Models\Catalog\Inventory;
use App\Models\Catalog\Product;
use App\Models\Catalog\ProductVariant;
use App\Models\Order\Order;
use App\Models\Order\Payment;
use Database\Seeders\Core\RolePermissionSeeder;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class SecurityHardeningTest extends TestCase
{
    use DatabaseMigrations;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_cross_customer_idor_on_orders_and_payments_is_blocked(): void
    {
        $owner = $this->createUser('customer');
        $attacker = $this->createUser('customer');

        $order = Order::query()->create([
            'order_number' => 'VLR-IDOR-100',
            'user_id' => $owner->id,
            'customer_email' => $owner->email,
            'status' => OrderStatus::Pending->value,
            'payment_status' => PaymentStatus::Pending->value,
            'payment_method' => 'cash_on_delivery',
            'currency' => 'USD',
            'subtotal' => 25,
            'discount_total' => 0,
            'shipping_total' => 1.5,
            'tax_total' => 0,
            'grand_total' => 26.5,
        ]);

        Payment::query()->create([
            'order_id' => $order->id,
            'provider' => 'cod',
            'method' => 'cash_on_delivery',
            'payment_reference' => 'COD-IDOR-100',
            'status' => PaymentStatus::Pending->value,
            'amount' => 26.5,
            'currency' => 'USD',
        ]);

        // Unauthenticated cannot read customer order or payment
        $this->getJson('/api/v1/checkout/orders/VLR-IDOR-100')->assertNotFound();
        $this->getJson('/api/v1/orders/VLR-IDOR-100/payment')->assertNotFound();

        // Attacker customer cannot access owner's order or payment
        $this->actingAs($attacker, 'api')
            ->getJson('/api/v1/checkout/orders/VLR-IDOR-100')
            ->assertNotFound();

        $this->actingAs($attacker, 'api')
            ->getJson('/api/v1/orders/VLR-IDOR-100/payment')
            ->assertNotFound();

        $this->actingAs($attacker, 'api')
            ->getJson("/api/v1/account/orders/{$order->id}")
            ->assertNotFound();
    }

    public function test_disguised_executable_upload_is_rejected_by_magic_byte_validation(): void
    {
        $customer = $this->createUser('customer');

        $order = Order::query()->create([
            'order_number' => 'VLR-MIME-100',
            'user_id' => $customer->id,
            'customer_email' => $customer->email,
            'status' => OrderStatus::Pending->value,
            'payment_status' => PaymentStatus::Pending->value,
            'payment_method' => 'khqr',
            'currency' => 'USD',
            'subtotal' => 25,
            'discount_total' => 0,
            'shipping_total' => 1.5,
            'tax_total' => 0,
            'grand_total' => 26.5,
        ]);

        Payment::query()->create([
            'order_id' => $order->id,
            'provider' => 'bakong',
            'method' => 'khqr',
            'payment_reference' => 'KHQR-MIME-100',
            'status' => PaymentStatus::Pending->value,
            'amount' => 26.5,
            'currency' => 'USD',
        ]);

        // PHP script disguised with a .png filename must fail magic-byte validation
        $spoofed = UploadedFile::fake()->createWithContent('evil.png', "<?php echo 'hacked'; ?>");

        $this->actingAs($customer, 'api')
            ->postJson('/api/v1/orders/VLR-MIME-100/payment-proof', [
                'receipt' => $spoofed,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['receipt']);
    }

    public function test_customer_cannot_access_phase4_admin_endpoints(): void
    {
        $customer = $this->createUser('customer');

        $product = Product::query()->create([
            'name' => 'Velora Barrier Balm',
            'slug' => 'velora-barrier-balm',
            'sku' => 'BAR-1',
            'price' => 19.00,
            'stock_quantity' => 5,
            'is_active' => true,
        ]);

        $variant = ProductVariant::query()->create([
            'product_id' => $product->id,
            'sku' => 'BAR-VAR-1',
            'name' => '50ml',
            'price' => 19.00,
            'stock_quantity' => 5,
            'is_active' => true,
        ]);

        $inventory = Inventory::query()->create([
            'product_id' => $product->id,
            'product_variant_id' => $variant->id,
            'quantity' => 5,
            'reserved_quantity' => 0,
            'low_stock_threshold' => 2,
        ]);

        $this->actingAs($customer, 'api')->getJson('/api/v1/admin/categories')->assertForbidden();
        $this->actingAs($customer, 'api')->getJson('/api/v1/admin/coupons')->assertForbidden();
        $this->actingAs($customer, 'api')->getJson('/api/v1/admin/inventory')->assertForbidden();
        $this->actingAs($customer, 'api')->postJson("/api/v1/admin/inventory/{$inventory->id}/adjust", [
            'type' => 'stock_in',
            'quantity' => 10,
            'reason' => 'Tamper',
        ])->assertForbidden();
        $this->actingAs($customer, 'api')->getJson('/api/v1/admin/reviews')->assertForbidden();
    }

    public function test_health_endpoint_does_not_leak_secrets_or_stack_traces(): void
    {
        $response = $this->getJson('/api/v1/health')
            ->assertOk()
            ->assertJsonStructure([
                'success',
                'message',
                'data' => ['app', 'version', 'environment', 'database'],
            ]);

        $raw = (string) $response->getContent();
        $this->assertStringNotContainsString('DB_PASSWORD', $raw);
        $this->assertStringNotContainsString('JWT_SECRET', $raw);
        $this->assertStringNotContainsString('CLOUDINARY_API_SECRET', $raw);
    }

    private function createUser(string $roleSlug): User
    {
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach(Role::query()->where('slug', $roleSlug)->firstOrFail());

        return $user;
    }
}
