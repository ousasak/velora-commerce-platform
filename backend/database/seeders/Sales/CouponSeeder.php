<?php

namespace Database\Seeders\Sales;

use App\Models\Order\Coupon;
use Illuminate\Database\Seeder;

class CouponSeeder extends Seeder
{
    public function run(): void
    {
        $now = now();

        $coupons = [
            [
                'code' => 'WELCOME10',
                'name' => 'Welcome 10% Off Fragrance',
                'type' => 'percent',
                'value' => 10.00,
                'min_order_amount' => 25.00,
                'max_discount_amount' => 20.00,
                'usage_limit' => 1000,
                'per_user_limit' => 2,
                'is_active' => true,
                'starts_at' => $now->copy()->subDays(45),
                'ends_at' => $now->copy()->addMonths(6),
            ],
            [
                'code' => 'PERFUME15',
                'name' => 'Signature Collection 15% Off',
                'type' => 'percent',
                'value' => 15.00,
                'min_order_amount' => 80.00,
                'max_discount_amount' => 25.00,
                'usage_limit' => 500,
                'per_user_limit' => 2,
                'is_active' => true,
                'starts_at' => $now->copy()->subDays(30),
                'ends_at' => $now->copy()->addMonths(3),
            ],
            [
                'code' => 'SCENT5',
                'name' => '$5 Off Everyday Perfumes',
                'type' => 'fixed',
                'value' => 5.00,
                'min_order_amount' => 35.00,
                'max_discount_amount' => null,
                'usage_limit' => 800,
                'per_user_limit' => 3,
                'is_active' => true,
                'starts_at' => $now->copy()->subDays(20),
                'ends_at' => $now->copy()->addMonths(4),
            ],
            [
                'code' => 'GIFT20',
                'name' => 'Seasonal Gift Coffret 20% Off',
                'type' => 'percent',
                'value' => 20.00,
                'min_order_amount' => 100.00,
                'max_discount_amount' => 35.00,
                'usage_limit' => 300,
                'per_user_limit' => 1,
                'is_active' => true,
                'starts_at' => $now->copy()->addDays(5),
                'ends_at' => $now->copy()->addMonths(2),
            ],
            [
                'code' => 'SUMMER8',
                'name' => 'Early Summer $8 Off',
                'type' => 'fixed',
                'value' => 8.00,
                'min_order_amount' => 45.00,
                'max_discount_amount' => null,
                'usage_limit' => 400,
                'per_user_limit' => 1,
                'is_active' => true,
                'starts_at' => $now->copy()->subMonths(2),
                'ends_at' => $now->copy()->subDays(10),
            ],
        ];

        foreach ($coupons as $coupon) {
            Coupon::query()->updateOrCreate(
                ['code' => $coupon['code']],
                $coupon
            );
        }
    }
}
