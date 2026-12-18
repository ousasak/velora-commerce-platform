<?php

namespace Tests\Feature\Api\V1\Admin;

use App\Enums\Auth\RoleSlug;
use App\Models\Auth\Role;
use App\Models\Auth\User;
use App\Models\Catalog\Category;
use App\Models\Catalog\Product;
use Database\Seeders\Core\RolePermissionSeeder;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class LocalMediaStorageTest extends TestCase
{
    use DatabaseMigrations;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolePermissionSeeder::class);

        config()->set('services.cloudinary.cloud_name', '');
        config()->set('services.cloudinary.api_key', '');
        config()->set('services.cloudinary.api_secret', '');
    }

    private function createAdminUser(): User
    {
        $role = Role::query()->where('slug', RoleSlug::Admin->value)->firstOrFail();

        $user = User::query()->create([
            'name' => 'Admin Media User',
            'email' => 'admin-media@velorastore.test',
            'password' => bcrypt('password'),
            'is_active' => true,
            'email_verified_at' => now(),
        ]);

        $user->roles()->sync([$role->id]);

        return $user;
    }

    public function test_admin_can_upload_product_and_site_media_to_local_public_storage_when_cloudinary_is_unconfigured(): void
    {
        Storage::fake('public');
        $admin = $this->createAdminUser();

        // 1. cloudinary-signature signals local mode cleanly without 500 error
        $this->actingAs($admin, 'api')
            ->postJson('/api/v1/admin/media/cloudinary-signature')
            ->assertOk()
            ->assertJsonPath('data.mode', 'local')
            ->assertJsonPath('data.upload_url', '/admin/media/local-upload');

        // 2. Upload product image to local public disk & attach to product
        $category = Category::query()->create([
            'name' => 'Perfume',
            'slug' => 'perfume',
            'is_active' => true,
        ]);

        $product = Product::query()->create([
            'category_id' => $category->id,
            'name' => 'Velora Scent',
            'slug' => 'velora-scent',
            'sku' => 'VEL-LOCAL-01',
            'price' => 25.00,
            'stock_quantity' => 10,
            'track_inventory' => true,
            'is_active' => true,
        ]);

        $productFile = UploadedFile::fake()->image('perfume.jpg', 300, 300);
        $uploadResponse = $this->actingAs($admin, 'api')
            ->post('/api/v1/admin/media/local-upload', ['file' => $productFile], ['Accept' => 'application/json'])
            ->assertCreated();

        $uploadedUrl = (string) $uploadResponse->json('data.secure_url');
        $this->assertStringStartsWith('/storage/images/products/', $uploadedUrl);
        $diskRelative = ltrim(substr($uploadedUrl, strlen('/storage/')), '/');
        Storage::disk('public')->assertExists($diskRelative);

        // 3. Attach local /storage/ path via ProductImageController and verify delete removes disk file
        $attachResponse = $this->actingAs($admin, 'api')
            ->postJson("/api/v1/admin/products/{$product->id}/images", [
                'path' => $uploadedUrl,
                'is_primary' => true,
            ])
            ->assertCreated()
            ->assertJsonPath('data.image.url', $uploadedUrl);

        $imageId = (int) $attachResponse->json('data.image.id');

        $this->actingAs($admin, 'api')
            ->deleteJson("/api/v1/admin/products/{$product->id}/images/{$imageId}")
            ->assertOk();

        Storage::disk('public')->assertMissing($diskRelative);

        // 4. Upload activity image via SiteMediaController to local public disk
        $activityFile = UploadedFile::fake()->image('activity.jpg', 400, 300);
        $siteResponse = $this->actingAs($admin, 'api')
            ->post('/api/v1/admin/media/site-settings', [
                'kind' => 'activity_image',
                'file' => $activityFile,
            ], ['Accept' => 'application/json'])
            ->assertCreated();

        $activityUrl = (string) $siteResponse->json('data.url');
        $this->assertStringStartsWith('/storage/images/site-settings/', $activityUrl);
        Storage::disk('public')->assertExists(ltrim(substr($activityUrl, strlen('/storage/')), '/'));
    }
}
