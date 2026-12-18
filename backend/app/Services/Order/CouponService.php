<?php

namespace App\Services\Order;

use App\Models\Order\Coupon;
use App\Models\Order\CouponUsage;
use Illuminate\Validation\ValidationException;

/**
 * Validates coupons and computes authoritative discount amounts in USD.
 */
class CouponService
{
    /**
     * @return array{
     *   coupon: Coupon,
     *   discount_amount: float
     * }
     */
    public function evaluate(
        string $rawCode,
        float $subtotal,
        ?int $userId = null,
        ?string $customerEmail = null,
        bool $lock = false,
        string $errorField = 'coupon_code',
    ): array {
        $code = strtoupper(trim($rawCode));
        if ($code === '') {
            throw ValidationException::withMessages([
                $errorField => ['Coupon code is required.'],
            ]);
        }

        $query = Coupon::query()->where('code', $code);
        if ($lock) {
            $query->lockForUpdate();
        }

        $coupon = $query->first();
        if (! $coupon) {
            throw ValidationException::withMessages([
                $errorField => ['Invalid coupon code.'],
            ]);
        }

        if (! $coupon->is_active) {
            throw ValidationException::withMessages([
                $errorField => ['This coupon is no longer active.'],
            ]);
        }

        if ($coupon->starts_at && $coupon->starts_at->isFuture()) {
            throw ValidationException::withMessages([
                $errorField => ['This coupon is not active yet.'],
            ]);
        }

        if ($coupon->ends_at && $coupon->ends_at->isPast()) {
            throw ValidationException::withMessages([
                $errorField => ['This coupon has expired.'],
            ]);
        }

        $minOrder = $coupon->min_order_amount !== null ? (float) $coupon->min_order_amount : null;
        if ($minOrder !== null && $subtotal < $minOrder) {
            throw ValidationException::withMessages([
                $errorField => [sprintf('Minimum order amount of $%.2f is required for this coupon.', $minOrder)],
            ]);
        }

        if ($coupon->usage_limit !== null && $coupon->usage_count >= $coupon->usage_limit) {
            throw ValidationException::withMessages([
                $errorField => ['This coupon has reached its usage limit.'],
            ]);
        }

        if ($coupon->per_user_limit !== null) {
            $perUserUsage = $this->countCustomerUsages($coupon->id, $userId, $customerEmail);
            if ($perUserUsage >= $coupon->per_user_limit) {
                throw ValidationException::withMessages([
                    $errorField => ['You have already reached the usage limit for this coupon.'],
                ]);
            }
        }

        $discount = $this->computeDiscountAmount($coupon, $subtotal);

        return [
            'coupon' => $coupon,
            'discount_amount' => $discount,
        ];
    }

    public function computeDiscountAmount(Coupon $coupon, float $subtotal): float
    {
        $safeSubtotal = max(0.0, round($subtotal, 2));
        $type = strtolower(trim((string) $coupon->type));
        $value = max(0.0, (float) $coupon->value);

        $discount = match ($type) {
            'percent', 'percentage' => round($safeSubtotal * ($value / 100), 2),
            'fixed' => round($value, 2),
            default => 0.0,
        };

        if ($coupon->max_discount_amount !== null && (float) $coupon->max_discount_amount > 0) {
            $discount = min($discount, round((float) $coupon->max_discount_amount, 2));
        }

        return max(0.0, min($safeSubtotal, round($discount, 2)));
    }

    private function countCustomerUsages(int $couponId, ?int $userId, ?string $customerEmail): int
    {
        if ($userId !== null) {
            return CouponUsage::query()
                ->where('coupon_id', $couponId)
                ->where('user_id', $userId)
                ->count();
        }

        $normalizedEmail = $customerEmail !== null ? strtolower(trim($customerEmail)) : '';
        if ($normalizedEmail === '') {
            return 0;
        }

        return CouponUsage::query()
            ->where('coupon_id', $couponId)
            ->whereRaw('LOWER(customer_email) = ?', [$normalizedEmail])
            ->count();
    }
}
