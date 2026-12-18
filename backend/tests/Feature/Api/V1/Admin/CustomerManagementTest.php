<?php

namespace Tests\Feature\Api\V1\Admin;

use App\Enums\Order\OrderStatus;
use App\Enums\Order\PaymentMethod;
use App\Enums\Order\PaymentStatus;
use App\Models\Auth\Role;
use App\Models\Auth\User;
use App\Models\Order\Order;
use Database\Seeders\Core\RolePermissionSeeder;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Tests\TestCase;

class CustomerManagementTest extends TestCase
{
    use DatabaseMigrations;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_admin_customers_index_returns_total_spent_filtering_and_sorting(): void
    {
        $admin = $this->createUserWithRole('admin');
        $customerRole = Role::query()->where('slug', 'customer')->firstOrFail();

        $emma = User::factory()->create([
            'name' => 'Emma Wilson',
            'email' => 'emma@example.com',
            'is_active' => true,
        ]);
        $emma->roles()->attach($customerRole);

        $david = User::factory()->create([
            'name' => 'David Kim',
            'email' => 'david@tech.io',
            'is_active' => false,
        ]);
        $david->roles()->attach($customerRole);

        Order::query()->create([
            'order_number' => 'VLR-C101',
            'user_id' => $emma->id,
            'customer_name' => $emma->name,
            'status' => OrderStatus::Delivered->value,
            'payment_status' => PaymentStatus::Paid->value,
            'payment_method' => PaymentMethod::Khqr->value,
            'currency' => 'USD',
            'subtotal' => 250.00,
            'grand_total' => 250.00,
            'placed_at' => now(),
        ]);

        Order::query()->create([
            'order_number' => 'VLR-C102',
            'user_id' => $emma->id,
            'customer_name' => $emma->name,
            'status' => OrderStatus::Cancelled->value,
            'payment_status' => PaymentStatus::Failed->value,
            'payment_method' => PaymentMethod::Khqr->value,
            'currency' => 'USD',
            'subtotal' => 999.00,
            'grand_total' => 999.00,
            'placed_at' => now(),
        ]);

        Order::query()->create([
            'order_number' => 'VLR-C103',
            'user_id' => $david->id,
            'customer_name' => $david->name,
            'status' => OrderStatus::Cancelled->value,
            'payment_status' => PaymentStatus::Refunded->value,
            'payment_method' => PaymentMethod::CashOnDelivery->value,
            'currency' => 'USD',
            'subtotal' => 100.00,
            'grand_total' => 100.00,
            'placed_at' => now(),
        ]);

        $response = $this->actingAs($admin, 'api')
            ->getJson('/api/v1/admin/customers?sort_by=total_spent&sort_dir=desc&per_page=10')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('meta.total', null)
            ->assertJsonPath('data.meta.total', 2)
            ->assertJsonPath('data.items.0.id', $emma->id)
            ->assertJsonPath('data.items.0.orders_count', 2)
            ->assertJsonPath('data.items.0.total_spent', 250)
            ->assertJsonPath('data.items.1.id', $david->id)
            ->assertJsonPath('data.items.1.total_spent', 0);

        $this->assertSame(10, $response->json('data.meta.per_page'));

        $this->actingAs($admin, 'api')
            ->getJson('/api/v1/admin/customers?is_active=0&search=david')
            ->assertOk()
            ->assertJsonPath('data.meta.total', 1)
            ->assertJsonPath('data.items.0.id', $david->id);

        $this->actingAs($admin, 'api')
            ->getJson("/api/v1/admin/customers/{$emma->id}")
            ->assertOk()
            ->assertJsonPath('data.customer.total_spent', 250)
            ->assertJsonCount(2, 'data.customer.orders');

        $this->actingAs($admin, 'api')
            ->patchJson("/api/v1/admin/customers/{$david->id}", ['is_active' => true])
            ->assertOk()
            ->assertJsonPath('data.customer.is_active', true);
    }

    private function createUserWithRole(string $slug): User
    {
        $user = User::factory()->create(['is_active' => true]);
        $role = Role::query()->where('slug', $slug)->firstOrFail();
        $user->roles()->attach($role);

        return $user;
    }
}
