<?php

namespace Database\Seeders\Catalog;

use App\Enums\Auth\RoleSlug;
use App\Models\Auth\User;
use App\Models\Catalog\Product;
use App\Models\Catalog\Review;
use App\Models\Order\Order;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class PerfumeReviewsSeeder extends Seeder
{
    public function run(): void
    {
        $products = Product::query()
            ->where('sku', 'like', 'VLR-PRF-%')
            ->orderBy('id')
            ->get()
            ->keyBy('slug');

        $customers = User::query()
            ->whereHas('roles', fn ($q) => $q->where('slug', RoleSlug::Customer->value))
            ->orderBy('id')
            ->get()
            ->values();

        $moderatorId = User::query()->where('email', 'manager@velorastore.test')->value('id')
            ?? User::query()->where('email', 'admin@velorastore.test')->value('id');

        if ($products->isEmpty() || $customers->isEmpty()) {
            return;
        }

        $deliveredOrders = Order::query()
            ->with('items')
            ->where('status', 'delivered')
            ->get()
            ->keyBy('user_id');

        $reviews = [
            ['slug' => 'velora-lumiere-eau-de-parfum', 'customer' => 0, 'rating' => 5, 'shade' => '50ml', 'skin_type' => 'All skin types', 'status' => 'approved', 'title' => 'Soft floral trail that lasts all workday', 'body' => 'Two sprays in the morning easily stay until evening. Pear blossom and jasmine feel clean even in Phnom Penh heat.'],
            ['slug' => 'velora-lumiere-eau-de-parfum', 'customer' => 1, 'rating' => 5, 'shade' => '100ml', 'skin_type' => 'Dry', 'status' => 'approved', 'title' => 'My daily signature bottle', 'body' => 'Upgraded to the 100ml bottle after finishing the discovery set. Elegant packaging and authentic longevity.'],
            ['slug' => 'khmer-oud-koh-kong-royal-extrait', 'customer' => 2, 'rating' => 5, 'shade' => '50ml', 'skin_type' => 'Normal', 'status' => 'approved', 'title' => 'Deep Cambodian oud without harshness', 'body' => 'Rich saffron opening that dries down into smooth woody amber. Easily lasts 12 hours on clothes.'],
            ['slug' => 'khmer-oud-koh-kong-royal-extrait', 'customer' => 4, 'rating' => 5, 'shade' => '30ml', 'skin_type' => 'Combination', 'status' => 'approved', 'title' => 'Wedding and evening compliment magnet', 'body' => 'Warm, regal, and long-lasting. Arrived in Battambang securely bubble-wrapped.'],
            ['slug' => 'noir-ambre-vanilla-velours-edp', 'customer' => 3, 'rating' => 5, 'shade' => '50ml', 'skin_type' => 'Dry', 'status' => 'approved', 'title' => 'Creamy vanilla and toasted tonka', 'body' => 'Cozy gourmand scent without being overly sweet. Pairs nicely with unscented lotion.'],
            ['slug' => 'velora-discovery-perfume-vial-coffret', 'customer' => 5, 'rating' => 5, 'shade' => 'Signature 4x10ml', 'skin_type' => 'All skin types', 'status' => 'approved', 'title' => 'Best gift box for trying four scents', 'body' => 'The 10ml atomizers are super convenient for handbags and weekend trips to Kampot.'],
            ['slug' => 'aqua-botanique-bergamot-soleil-edt', 'customer' => 6, 'rating' => 4, 'shade' => '100ml', 'skin_type' => 'Oily', 'status' => 'approved', 'title' => 'Crisp citrus for humid afternoons', 'body' => 'Refreshing bergamot and mint opening. Light and non-cloying during hot commutes.'],
            ['slug' => 'maison-lumiere-rose-de-mai-edp', 'customer' => 7, 'rating' => 5, 'shade' => '50ml', 'skin_type' => 'Sensitive', 'status' => 'approved', 'title' => 'Natural dewy rose scent', 'body' => 'Smells like fresh rose petals after rain rather than synthetic candy rose.'],
            ['slug' => 'velora-atelier-oud-rose-velvet', 'customer' => 1, 'rating' => 5, 'shade' => '50ml', 'skin_type' => 'Normal', 'status' => 'approved', 'title' => 'Balanced rose and smooth oud', 'body' => 'Sophisticated evening perfume with gorgeous velvet presentation.'],
            ['slug' => 'aqua-botanique-ocean-vetiver-edt', 'customer' => 2, 'rating' => 5, 'shade' => '100ml', 'skin_type' => 'Combination', 'status' => 'approved', 'title' => 'Clean office scent for men', 'body' => 'Fresh grapefruit and woody vetiver dry-down. Very versatile year-round.'],
            ['slug' => 'botanica-mist-lotus-dew-body-mist', 'customer' => 6, 'rating' => 5, 'shade' => '150ml Mist', 'skin_type' => 'Sensitive', 'status' => 'approved', 'title' => 'Gentle on hair and skin', 'body' => 'Light lotus freshness right after showering without drying out my hair ends.'],
            ['slug' => 'khmer-oud-heritage-coffret', 'customer' => 4, 'rating' => 5, 'shade' => '3x15ml Gift Box', 'skin_type' => 'Normal', 'status' => 'approved', 'title' => 'Luxury velvet gift presentation', 'body' => 'Bought as an anniversary present; all three extraits project wonderfully.'],
            ['slug' => 'velora-his-hers-signature-duo', 'customer' => 0, 'rating' => 5, 'shade' => '2x50ml Gift Box', 'skin_type' => 'All skin types', 'status' => 'approved', 'title' => 'Perfect couple perfume gift', 'body' => 'Both bottles came ribbon-wrapped with complimentary tester strips.'],
            ['slug' => 'velora-jasmine-blanc-edp', 'customer' => 3, 'rating' => 4, 'shade' => '50ml', 'skin_type' => 'Normal', 'status' => 'approved', 'title' => 'Authentic night-blooming jasmine', 'body' => 'Bright floral heart and soft sandalwood finish that stays on silk scarves.'],
            // Pending moderation reviews (populate Dashboard Pending Reviews alert queue)
            ['slug' => 'noir-ambre-santal-dore-edp', 'customer' => 5, 'rating' => 5, 'shade' => '50ml', 'skin_type' => 'Normal', 'status' => 'pending', 'title' => 'Smooth creamy sandalwood', 'body' => 'Really calm woody profile that lasts around 8 hours on skin.'],
            ['slug' => 'khmer-oud-cardamom-amber-extrait', 'customer' => 2, 'rating' => 5, 'shade' => '50ml', 'skin_type' => 'Combination', 'status' => 'pending', 'title' => 'Warm cardamom spice opening', 'body' => 'Distinctive amber and agarwood trail ideal for evening events.'],
            ['slug' => 'botanica-mist-peach-blossom-hair-perfume', 'customer' => 7, 'rating' => 4, 'shade' => '50ml', 'skin_type' => 'Normal', 'status' => 'pending', 'title' => 'Sweet peach floral hair mist', 'body' => 'Keeps hair smelling clean even after riding outside in traffic.'],
            // Rejected example for moderation workflow testing
            ['slug' => 'botanica-mist-white-tea-zen-edt', 'customer' => 4, 'rating' => 2, 'shade' => '50ml', 'skin_type' => 'Normal', 'status' => 'rejected', 'title' => 'Test spam link post', 'body' => 'Check out external promo link instead of product review.'],
        ];

        DB::transaction(function () use ($reviews, $products, $customers, $deliveredOrders, $moderatorId): void {
            foreach ($reviews as $item) {
                $product = $products->get($item['slug']);
                $customer = $customers->get($item['customer']);
                if (! $product || ! $customer) {
                    continue;
                }

                $order = $deliveredOrders->get($customer->id);
                $orderItem = $order?->items->firstWhere('product_id', $product->id) ?? $order?->items->first();
                $status = $item['status'];

                Review::query()->updateOrCreate(
                    [
                        'product_id' => $product->id,
                        'user_id' => $customer->id,
                    ],
                    [
                        'order_id' => $order?->id,
                        'order_item_id' => $orderItem?->id,
                        'rating' => $item['rating'],
                        'title' => $item['title'],
                        'body' => $item['body'],
                        'skin_type' => $item['skin_type'],
                        'shade' => $item['shade'],
                        'is_approved' => $status === 'approved',
                        'status' => $status,
                        'is_verified_purchase' => true,
                        'rejection_reason' => $status === 'rejected' ? 'Contains external promotional spam.' : null,
                        'moderated_by' => $status === 'pending' ? null : $moderatorId,
                        'moderated_at' => $status === 'pending' ? null : now()->subDays(2),
                    ]
                );
            }

            foreach ($products as $product) {
                $stats = Review::query()
                    ->where('product_id', $product->id)
                    ->approved()
                    ->selectRaw('COUNT(*) as total_count, COALESCE(AVG(rating), 0) as avg_rating')
                    ->first();

                $count = (int) ($stats->total_count ?? 0);
                if ($count > 0) {
                    $product->update([
                        'reviews_count' => $count,
                        'average_rating' => round((float) $stats->avg_rating, 2),
                    ]);
                }
            }
        });
    }
}
