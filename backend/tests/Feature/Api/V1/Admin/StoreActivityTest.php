<?php

namespace Tests\Feature\Api\V1\Admin;

use App\Enums\Site\StoreActivityType;
use App\Models\Auth\Role;
use App\Models\Auth\User;
use App\Models\Site\StoreActivity;
use Database\Seeders\Core\RolePermissionSeeder;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Tests\TestCase;

class StoreActivityTest extends TestCase
{
    use DatabaseMigrations;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_public_endpoint_returns_only_active_ordered_activities(): void
    {
        StoreActivity::query()->create([
            'title_en' => 'Second Event',
            'title_km' => 'ព្រឹត្តិការណ៍ទី ២',
            'image_url' => '/images/categories/beauty/perfume.jpg',
            'activity_type' => StoreActivityType::Event->value,
            'is_active' => true,
            'sort_order' => 2,
        ]);

        StoreActivity::query()->create([
            'title_en' => 'First Promotion',
            'title_km' => 'ការផ្សព្វផ្សាយទី ១',
            'image_url' => '/images/banners/beauty-hero-banner.jpg',
            'activity_type' => StoreActivityType::Promotion->value,
            'is_active' => true,
            'sort_order' => 1,
        ]);

        StoreActivity::query()->create([
            'title_en' => 'Hidden Draft',
            'title_km' => 'សេចក្តីព្រាង',
            'image_url' => '/images/categories/beauty/skincare.jpg',
            'activity_type' => StoreActivityType::Launch->value,
            'is_active' => false,
            'sort_order' => 0,
        ]);

        $this->getJson('/api/v1/activities')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonCount(2, 'data.activities')
            ->assertJsonPath('data.activities.0.title_en', 'First Promotion')
            ->assertJsonPath('data.activities.1.title_en', 'Second Event')
            ->assertJsonMissingPath('data.activities.0.cloudinary_public_id');
    }

    public function test_admin_routes_enforce_authentication_and_role_boundaries(): void
    {
        $this->getJson('/api/v1/admin/activities')->assertUnauthorized();

        $staff = $this->createUserWithRole('staff');
        $customer = $this->createUserWithRole('customer');

        $this->actingAs($staff, 'api')
            ->getJson('/api/v1/admin/activities')
            ->assertForbidden();

        $this->actingAs($customer, 'api')
            ->getJson('/api/v1/admin/activities')
            ->assertForbidden();
    }

    public function test_admin_can_create_update_reorder_and_delete_store_activities(): void
    {
        $admin = $this->createUserWithRole('admin');

        $firstResponse = $this->actingAs($admin, 'api')
            ->postJson('/api/v1/admin/activities', [
                'title_en' => 'AEON Perfume Pop-Up',
                'title_km' => 'ស្តង់ទឹកអប់នៅ AEON',
                'description_en' => 'Live fragrance tasting booth.',
                'description_km' => 'ស្តង់សាកល្បងក្លិនទឹកអប់ផ្ទាល់។',
                'image_url' => '/images/banners/beauty-hero-banner.jpg',
                'activity_type' => StoreActivityType::Event->value,
                'location' => 'AEON Mall Phnom Penh',
                'activity_date' => '2026-12-16',
                'is_active' => true,
            ])
            ->assertCreated()
            ->assertJsonPath('data.activity.title_en', 'AEON Perfume Pop-Up')
            ->assertJsonPath('data.activity.sort_order', 0);

        $firstId = (int) $firstResponse->json('data.activity.id');

        $secondResponse = $this->actingAs($admin, 'api')
            ->postJson('/api/v1/admin/activities', [
                'title_en' => 'Holiday Gift Launch',
                'title_km' => 'ការសម្ពោធឈុតកាដូ',
                'image_url' => '/images/categories/beauty/gift-travel-sets.jpg',
                'activity_type' => StoreActivityType::Launch->value,
                'is_active' => true,
            ])
            ->assertCreated()
            ->assertJsonPath('data.activity.sort_order', 1);

        $secondId = (int) $secondResponse->json('data.activity.id');

        // Prime public cache
        $this->getJson('/api/v1/activities')
            ->assertOk()
            ->assertJsonPath('data.activities.0.id', $firstId);

        // Reorder reverses order and busts public cache
        $this->actingAs($admin, 'api')
            ->postJson('/api/v1/admin/activities/reorder', [
                'ids' => [$secondId, $firstId],
            ])
            ->assertOk()
            ->assertJsonPath('data.activities.0.id', $secondId);

        $this->getJson('/api/v1/activities')
            ->assertOk()
            ->assertJsonPath('data.activities.0.id', $secondId);

        // Update activity
        $this->actingAs($admin, 'api')
            ->putJson("/api/v1/admin/activities/{$firstId}", [
                'title_en' => 'AEON Perfume Expo',
                'is_active' => false,
            ])
            ->assertOk()
            ->assertJsonPath('data.activity.title_en', 'AEON Perfume Expo')
            ->assertJsonPath('data.activity.is_active', false);

        // Public cache refreshed -> only 1 active activity left
        $this->getJson('/api/v1/activities')
            ->assertOk()
            ->assertJsonCount(1, 'data.activities');

        // Filter search on admin index
        $this->actingAs($admin, 'api')
            ->getJson('/api/v1/admin/activities?search=Expo&is_active=false')
            ->assertOk()
            ->assertJsonCount(1, 'data.activities')
            ->assertJsonPath('data.activities.0.id', $firstId);

        // Delete activity
        $this->actingAs($admin, 'api')
            ->deleteJson("/api/v1/admin/activities/{$firstId}")
            ->assertOk();

        $this->assertDatabaseMissing('store_activities', ['id' => $firstId]);
    }

    private function createUserWithRole(string $roleSlug): User
    {
        $role = Role::query()->where('slug', $roleSlug)->firstOrFail();

        $user = User::query()->create([
            'name' => ucfirst($roleSlug).' User',
            'email' => $roleSlug.'-'.uniqid().'@velorastore.test',
            'password' => bcrypt('password'),
            'is_active' => true,
            'email_verified_at' => now(),
        ]);

        $user->roles()->sync([$role->id]);

        return $user;
    }
}
