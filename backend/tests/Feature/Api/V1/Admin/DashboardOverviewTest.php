<?php

namespace Tests\Feature\Api\V1\Admin;

use App\Enums\Order\OrderStatus;
use App\Enums\Order\PaymentMethod;
use App\Enums\Order\PaymentStatus;
use App\Models\Auth\Role;
use App\Models\Auth\User;
use App\Models\Catalog\Inventory;
use App\Models\Catalog\Product;
use App\Models\Catalog\Review;
use App\Models\Order\Order;
use App\Models\Order\OrderItem;
use App\Models\Order\Payment;
use Database\Seeders\Core\RolePermissionSeeder;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Tests\TestCase;

class DashboardOverviewTest extends TestCase
{
    use DatabaseMigrations;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_dashboard_overview_requires_admin_portal_role(): void
    {
        $customer = $this->createUserWithRole('customer');

        $this->actingAs($customer, 'api')
            ->getJson('/api/v1/admin/dashboard')
            ->assertForbidden();
    }

    public function test_dashboard_overview_aggregates_business_metrics_accurately(): void
    {
        $admin = $this->createUserWithRole('admin');
        $staff = $this->createUserWithRole('staff');
        $customer = $this->createUserWithRole('customer');

        $serum = Product::query()->create([
            'name' => 'Hydra Glow Serum',
            'slug' => 'hydra-glow-serum',
            'sku' => 'HGS-001',
            'price' => 40.00,
            'cost_price' => 15.00,
            'stock_quantity' => 3,
            'track_inventory' => true,
            'is_active' => true,
        ]);

        Inventory::query()->create([
            'product_id' => $serum->id,
            'quantity' => 3,
            'reserved_quantity' => 0,
            'low_stock_threshold' => 5,
            'warehouse' => 'main',
        ]);

        $cleanser = Product::query()->create([
            'name' => 'Gentle Gel Cleanser',
            'slug' => 'gentle-gel-cleanser',
            'sku' => 'GGC-002',
            'price' => 25.00,
            'cost_price' => 10.00,
            'stock_quantity' => 0,
            'track_inventory' => true,
            'is_active' => true,
        ]);

        Inventory::query()->create([
            'product_id' => $cleanser->id,
            'quantity' => 0,
            'reserved_quantity' => 0,
            'low_stock_threshold' => 5,
            'warehouse' => 'main',
        ]);

        // Order 1: today, paid KHQR
        $order1 = Order::query()->create([
            'order_number' => 'VLR-1001',
            'user_id' => $customer->id,
            'customer_name' => 'Sokha Chan',
            'status' => OrderStatus::Delivered->value,
            'payment_status' => PaymentStatus::Paid->value,
            'payment_method' => PaymentMethod::Khqr->value,
            'currency' => 'USD',
            'subtotal' => 80.00,
            'grand_total' => 80.00,
            'placed_at' => now(),
        ]);

        OrderItem::query()->create([
            'order_id' => $order1->id,
            'product_id' => $serum->id,
            'product_name' => $serum->name,
            'sku' => $serum->sku,
            'quantity' => 2,
            'unit_price' => 40.00,
            'total_price' => 80.00,
        ]);

        // Order 2: 5 days ago, pending COD with pending payment proof
        $order2 = Order::query()->create([
            'order_number' => 'VLR-1002',
            'user_id' => $customer->id,
            'customer_name' => 'Dara Kim',
            'status' => OrderStatus::Pending->value,
            'payment_status' => PaymentStatus::Pending->value,
            'payment_method' => PaymentMethod::CashOnDelivery->value,
            'currency' => 'USD',
            'subtotal' => 25.00,
            'grand_total' => 25.00,
            'placed_at' => now()->subDays(5),
        ]);

        OrderItem::query()->create([
            'order_id' => $order2->id,
            'product_id' => $cleanser->id,
            'product_name' => $cleanser->name,
            'sku' => $cleanser->sku,
            'quantity' => 1,
            'unit_price' => 25.00,
            'total_price' => 25.00,
        ]);

        Payment::query()->create([
            'order_id' => $order2->id,
            'provider' => 'bakong',
            'method' => PaymentMethod::Khqr->value,
            'status' => PaymentStatus::Pending->value,
            'amount' => 25.00,
            'currency' => 'USD',
            'proof_status' => 'pending_review',
        ]);

        // Order 3: cancelled (excluded from revenue and active order counts)
        $order3 = Order::query()->create([
            'order_number' => 'VLR-1003',
            'user_id' => $customer->id,
            'customer_name' => 'Cancelled Buyer',
            'status' => OrderStatus::Cancelled->value,
            'payment_status' => PaymentStatus::Failed->value,
            'payment_method' => PaymentMethod::AbaPayWay->value,
            'currency' => 'USD',
            'subtotal' => 100.00,
            'grand_total' => 100.00,
            'placed_at' => now()->subDays(2),
        ]);

        OrderItem::query()->create([
            'order_id' => $order3->id,
            'product_id' => $serum->id,
            'product_name' => $serum->name,
            'sku' => $serum->sku,
            'quantity' => 2,
            'unit_price' => 50.00,
            'total_price' => 100.00,
        ]);

        Review::query()->create([
            'product_id' => $serum->id,
            'user_id' => $customer->id,
            'order_id' => $order1->id,
            'rating' => 5,
            'title' => 'Love it',
            'body' => 'Great serum',
            'is_approved' => false,
            'status' => 'pending',
        ]);

        $response = $this->actingAs($admin, 'api')
            ->getJson('/api/v1/admin/dashboard?period=30d')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.range.period', '30d')
            ->assertJsonPath('data.today.revenue', 80)
            ->assertJsonPath('data.today.orders_count', 1)
            ->assertJsonPath('data.kpis.revenue', 105)
            ->assertJsonPath('data.kpis.paid_revenue', 80)
            ->assertJsonPath('data.kpis.orders_count', 2)
            ->assertJsonPath('data.kpis.average_order_value', 52.5)
            ->assertJsonPath('data.kpis.estimated_profit', 65)
            ->assertJsonPath('data.kpis.cancelled_orders_count', 1)
            ->assertJsonPath('data.kpis.total_customers', 1)
            ->assertJsonPath('data.kpis.repeat_customers', 1)
            ->assertJsonPath('data.kpis.active_products', 2)
            ->assertJsonPath('data.attention.pending_orders', 1)
            ->assertJsonPath('data.attention.pending_payment_proofs', 1)
            ->assertJsonPath('data.attention.low_stock_items', 1)
            ->assertJsonPath('data.attention.out_of_stock_items', 1)
            ->assertJsonPath('data.attention.pending_reviews', 1);

        $this->assertCount(30, $response->json('data.trend'));
        $this->assertSame('Hydra Glow Serum', $response->json('data.top_products.0.name'));
        $this->assertSame('Gentle Gel Cleanser', $response->json('data.low_stock_alerts.0.product_name'));
        $this->assertSame('VLR-1003', $response->json('data.recent_orders.0.order_number'));

        // Staff role can also view dashboard overview
        $this->actingAs($staff, 'api')
            ->getJson('/api/v1/admin/dashboard?period=7d')
            ->assertOk()
            ->assertJsonCount(7, 'data.trend');

        // Invalid period rejected
        $this->actingAs($admin, 'api')
            ->getJson('/api/v1/admin/dashboard?period=invalid')
            ->assertStatus(422);
    }

    private function createUserWithRole(string $slug): User
    {
        $user = User::factory()->create(['is_active' => true]);
        $role = Role::query()->where('slug', $slug)->firstOrFail();
        $user->roles()->attach($role);

        return $user;
    }
}
