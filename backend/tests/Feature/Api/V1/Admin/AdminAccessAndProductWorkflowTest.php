<?php

namespace Tests\Feature\Api\V1\Admin;

use App\Models\Auth\Permission;
use App\Models\Auth\Role;
use App\Models\Auth\User;
use Database\Seeders\Core\RolePermissionSeeder;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Tests\TestCase;

class AdminAccessAndProductWorkflowTest extends TestCase
{
    use DatabaseMigrations;

    public function test_inactive_users_are_blocked_by_active_middleware(): void
    {
        $this->seed(RolePermissionSeeder::class);

        $role = Role::query()->where('slug', 'super-admin')->firstOrFail();
        $user = User::factory()->create(['is_active' => false]);
        $user->roles()->attach($role);

        $this->actingAs($user, 'api')
            ->getJson('/api/v1/auth/me')
            ->assertForbidden()
            ->assertJsonPath('message', 'This account has been deactivated.');
    }

    public function test_product_create_update_delete_and_report_endpoints_work_with_actions_and_services(): void
    {
        $this->seed(RolePermissionSeeder::class);

        $role = Role::query()->where('slug', 'admin')->firstOrFail();
        $admin = User::factory()->create(['is_active' => true]);
        $admin->roles()->attach($role);

        $staff = User::factory()->create(['is_active' => true]);
        $staff->roles()->attach(Role::query()->where('slug', 'staff')->firstOrFail());

        $this->actingAs($staff, 'api')
            ->postJson('/api/v1/admin/products', [
                'name' => 'Forbidden Item',
                'sku' => 'FORB-001',
                'price' => 10,
                'stock_quantity' => 5,
            ])
            ->assertForbidden();

        $created = $this->actingAs($admin, 'api')
            ->postJson('/api/v1/admin/products', [
                'name' => 'Structured Abaya',
                'sku' => 'STR-001',
                'price' => 45.50,
                'stock_quantity' => 12,
            ])
            ->assertCreated()
            ->assertJsonPath('data.product.slug', 'structured-abaya');

        $productId = $created->json('data.product.id');

        $this->assertDatabaseHas('inventories', [
            'product_id' => $productId,
            'quantity' => 12,
        ]);

        $this->actingAs($admin, 'api')
            ->putJson('/api/v1/admin/products/'.$productId, [
                'stock_quantity' => 7,
            ])
            ->assertOk()
            ->assertJsonPath('data.product.stock_quantity', 7);

        $this->assertDatabaseHas('inventories', [
            'product_id' => $productId,
            'quantity' => 7,
        ]);

        // Grant reports.view to verify refactored ReportController + ProductSalesReportService
        $reportsPermission = Permission::query()->where('slug', 'reports.view')->firstOrFail();
        $role->permissions()->syncWithoutDetaching([$reportsPermission->id]);

        $this->actingAs($admin, 'api')
            ->getJson('/api/v1/admin/reports/products?period=30d&search=Abaya')
            ->assertOk()
            ->assertJsonPath('data.summary.product_count', 1)
            ->assertJsonPath('data.categories.0.name', 'Uncategorized')
            ->assertJsonPath('data.brands.0.name', 'Unbranded');

        $this->actingAs($admin, 'api')
            ->deleteJson('/api/v1/admin/products/'.$productId)
            ->assertOk();

        $this->assertSoftDeleted('products', ['id' => $productId]);
    }
}
