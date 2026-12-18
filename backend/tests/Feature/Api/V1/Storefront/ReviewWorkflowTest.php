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
use App\Models\Order\OrderItem;
use Database\Seeders\Core\RolePermissionSeeder;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class ReviewWorkflowTest extends TestCase
{
    use DatabaseMigrations;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_verified_purchase_review_moderation_and_rating_summary(): void
    {
        [$product, $variant] = $this->createProduct();
        $buyer = $this->createUser('customer');
        $otherCustomer = $this->createUser('customer');
        $staff = $this->createUser('staff');
        $admin = $this->createUser('admin');

        // Unauthenticated cannot submit
        $this->postJson("/api/v1/products/{$product->slug}/reviews", [
            'rating' => 5,
            'title' => 'Great serum',
            'body' => 'Very hydrating on combination skin.',
        ])->assertUnauthorized();

        // Invalid rating rejected
        $this->actingAs($buyer, 'api')
            ->postJson("/api/v1/products/{$product->slug}/reviews", [
                'rating' => 6,
                'title' => 'Invalid rating',
                'body' => 'Out of bounds test.',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['rating']);

        // Cancelled order cannot be used to claim purchase eligibility
        $cancelledOrder = Order::query()->create([
            'order_number' => 'VLR-CAN-100',
            'user_id' => $buyer->id,
            'status' => OrderStatus::Cancelled->value,
            'payment_status' => PaymentStatus::Pending->value,
            'currency' => 'USD',
            'subtotal' => 24,
            'discount_total' => 0,
            'shipping_total' => 1.5,
            'tax_total' => 0,
            'grand_total' => 25.5,
        ]);

        $this->actingAs($buyer, 'api')
            ->postJson("/api/v1/products/{$product->slug}/reviews", [
                'rating' => 5,
                'title' => 'Cancelled Order Attempt',
                'body' => 'Trying to review against cancelled order.',
                'order_id' => $cancelledOrder->id,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['order_id']);

        // Non-purchaser tries to spoof is_verified_purchase => server forces false
        $unverified = $this->actingAs($otherCustomer, 'api')
            ->postJson("/api/v1/products/{$product->slug}/reviews", [
                'rating' => 3,
                'title' => 'Tried in store',
                'body' => 'Nice texture, subtle scent.',
                'is_verified_purchase' => true,
            ])
            ->assertCreated();

        $unverified->assertJsonPath('data.review.is_verified_purchase', false);
        $unverified->assertJsonPath('data.review.status', 'pending');
        $unverifiedId = (int) $unverified->json('data.review.id');

        // Eligible paid purchase yields verified purchase automatically
        $paidOrder = Order::query()->create([
            'order_number' => 'VLR-PAID-101',
            'user_id' => $buyer->id,
            'status' => OrderStatus::Confirmed->value,
            'payment_status' => PaymentStatus::Paid->value,
            'currency' => 'USD',
            'subtotal' => 24,
            'discount_total' => 0,
            'shipping_total' => 1.5,
            'tax_total' => 0,
            'grand_total' => 25.5,
        ]);

        OrderItem::query()->create([
            'order_id' => $paidOrder->id,
            'product_id' => $product->id,
            'product_variant_id' => $variant->id,
            'product_name' => $product->name,
            'sku' => $variant->sku,
            'quantity' => 1,
            'unit_price' => 24,
            'total_price' => 24,
        ]);

        $verified = $this->actingAs($buyer, 'api')
            ->postJson("/api/v1/products/{$product->slug}/reviews", [
                'rating' => 5,
                'title' => 'Silky glow without greasiness',
                'body' => 'Absorbs cleanly in Phnom Penh humidity.',
                'skin_type' => 'Combination',
                'shade' => '21N Ivory',
            ])
            ->assertCreated();

        $verified
            ->assertJsonPath('data.review.is_verified_purchase', true)
            ->assertJsonPath('data.review.status', 'pending')
            ->assertJsonPath('data.review.skin_type', 'Combination');

        $verifiedId = (int) $verified->json('data.review.id');

        // Duplicate review on same product blocked
        $this->actingAs($buyer, 'api')
            ->postJson("/api/v1/products/{$product->slug}/reviews", [
                'rating' => 4,
                'title' => 'Duplicate',
                'body' => 'Duplicate attempt.',
            ])
            ->assertStatus(422);

        // Other customer cannot edit buyer's review
        $this->actingAs($otherCustomer, 'api')
            ->putJson("/api/v1/reviews/{$verifiedId}", [
                'rating' => 1,
                'title' => 'Hijacked',
                'body' => 'Unauthorized edit.',
            ])
            ->assertForbidden();

        // Pending reviews are NOT visible publicly yet
        $this->getJson("/api/v1/products/{$product->slug}/reviews")
            ->assertOk()
            ->assertJsonPath('data.rating_summary.reviews_count', 0)
            ->assertJsonCount(0, 'data.items');

        // Staff (reviews.view only) cannot approve/reject
        $this->actingAs($staff, 'api')
            ->getJson('/api/v1/admin/reviews?status=pending')
            ->assertOk()
            ->assertJsonPath('data.meta.total', 2);

        $this->actingAs($staff, 'api')
            ->postJson("/api/v1/admin/reviews/{$verifiedId}/approve")
            ->assertForbidden();

        // Admin approves both -> public summary updates accurately (avg of 5 & 3 = 4.0)
        $this->actingAs($admin, 'api')
            ->postJson("/api/v1/admin/reviews/{$verifiedId}/approve")
            ->assertOk()
            ->assertJsonPath('data.review.status', 'approved');

        $this->actingAs($admin, 'api')
            ->postJson("/api/v1/admin/reviews/{$unverifiedId}/approve")
            ->assertOk();

        $this->getJson("/api/v1/products/{$product->slug}/reviews")
            ->assertOk()
            ->assertJsonPath('data.rating_summary.reviews_count', 2)
            ->assertJsonPath('data.rating_summary.average_rating', 4)
            ->assertJsonPath('data.rating_summary.distribution.5', 1)
            ->assertJsonPath('data.rating_summary.distribution.3', 1)
            ->assertJsonCount(2, 'data.items');

        // Admin rejects the unverified review -> hidden publicly and average becomes 5.0
        $this->actingAs($admin, 'api')
            ->postJson("/api/v1/admin/reviews/{$unverifiedId}/reject", [
                'reason' => 'Insufficient product feedback',
            ])
            ->assertOk()
            ->assertJsonPath('data.review.status', 'rejected');

        $this->getJson("/api/v1/products/{$product->slug}/reviews")
            ->assertOk()
            ->assertJsonPath('data.rating_summary.reviews_count', 1)
            ->assertJsonPath('data.rating_summary.average_rating', 5)
            ->assertJsonCount(1, 'data.items');

        // Customer account endpoint shows their own reviews
        $this->actingAs($buyer, 'api')
            ->getJson('/api/v1/account/reviews')
            ->assertOk()
            ->assertJsonCount(1, 'data.items');

        // Customer edits their approved review -> returns to pending moderation cleanly
        $this->actingAs($buyer, 'api')
            ->putJson("/api/v1/reviews/{$verifiedId}", [
                'rating' => 4,
                'title' => 'Updated review title',
                'body' => 'Still lovely after two months of daily use.',
            ])
            ->assertOk()
            ->assertJsonPath('data.review.status', 'pending');

        $this->getJson("/api/v1/products/{$product->slug}/reviews")
            ->assertOk()
            ->assertJsonPath('data.rating_summary.reviews_count', 0);
    }

    /**
     * @return array{0: Product, 1: ProductVariant}
     */
    private function createProduct(): array
    {
        $suffix = uniqid();
        $product = Product::query()->create([
            'name' => 'Velora Serum',
            'slug' => "velora-serum-{$suffix}",
            'sku' => "SKU-{$suffix}",
            'price' => 24.00,
            'stock_quantity' => 10,
            'track_inventory' => true,
            'is_active' => true,
            'published_at' => now(),
        ]);

        $variant = ProductVariant::query()->create([
            'product_id' => $product->id,
            'sku' => "VAR-{$suffix}",
            'name' => '30ml',
            'price' => 24.00,
            'stock_quantity' => 10,
            'is_active' => true,
            'attribute_data' => ['volume' => '30ml'],
        ]);

        Inventory::query()->create([
            'product_id' => $product->id,
            'product_variant_id' => $variant->id,
            'quantity' => 10,
            'reserved_quantity' => 0,
            'low_stock_threshold' => 2,
            'warehouse' => 'main',
        ]);

        return [$product, $variant];
    }

    private function createUser(string $roleSlug): User
    {
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach(Role::query()->where('slug', $roleSlug)->firstOrFail());

        return $user;
    }
}
