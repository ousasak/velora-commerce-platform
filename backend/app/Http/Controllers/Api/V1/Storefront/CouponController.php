<?php

namespace App\Http\Controllers\Api\V1\Storefront;

use App\Http\Controllers\Controller;
use App\Http\Requests\Storefront\ValidateCouponRequest;
use App\Models\Catalog\Product;
use App\Models\Catalog\ProductVariant;
use App\Services\Order\CouponService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;

class CouponController extends Controller
{
    public function __construct(private readonly CouponService $couponService) {}

    public function validateCode(ValidateCouponRequest $request): JsonResponse
    {
        $user = auth('api')->user();
        if ($user !== null && ! $user->is_active) {
            return ApiResponse::error('This account has been deactivated.', 403);
        }

        $validated = $request->validated();
        $subtotal = $this->calculateAuthoritativeSubtotal($validated['items']);

        $result = $this->couponService->evaluate(
            (string) $validated['code'],
            $subtotal,
            $user?->id,
            $validated['customer_email'] ?? $user?->email,
            lock: false,
            errorField: 'code',
        );

        $coupon = $result['coupon'];

        return ApiResponse::success([
            'valid' => true,
            'coupon' => [
                'code' => $coupon->code,
                'name' => $coupon->name,
                'type' => $coupon->type,
                'value' => (float) $coupon->value,
            ],
            'discount' => [
                'amount_usd' => $result['discount_amount'],
            ],
            'subtotal_usd' => $subtotal,
        ], 'Coupon applied successfully');
    }

    /**
     * @param  array<int, array{product_id: int, variant_id?: ?int, quantity: int}>  $items
     */
    private function calculateAuthoritativeSubtotal(array $items): float
    {
        $productIds = array_values(array_unique(array_column($items, 'product_id')));
        $variantIds = array_values(array_unique(array_filter(
            array_column($items, 'variant_id'),
            fn (mixed $id): bool => $id !== null
        )));

        $products = Product::query()
            ->whereIn('id', $productIds)
            ->where('is_active', true)
            ->get()
            ->keyBy('id');

        $variants = $variantIds !== []
            ? ProductVariant::query()
                ->whereIn('id', $variantIds)
                ->where('is_active', true)
                ->get()
                ->keyBy('id')
            : collect();

        $subtotal = 0.0;
        foreach ($items as $index => $item) {
            $product = $products->get((int) $item['product_id']);
            if (! $product) {
                throw ValidationException::withMessages([
                    "items.{$index}.product_id" => ['Selected product is unavailable.'],
                ]);
            }

            $variant = null;
            if (! empty($item['variant_id'])) {
                $variant = $variants->get((int) $item['variant_id']);
                if (! $variant || (int) $variant->product_id !== (int) $product->id) {
                    throw ValidationException::withMessages([
                        "items.{$index}.variant_id" => ['Selected product variant is unavailable.'],
                    ]);
                }
            }

            $unitPrice = round((float) ($variant && $variant->price !== null ? $variant->price : $product->price), 2);
            $subtotal = round($subtotal + ($unitPrice * (int) $item['quantity']), 2);
        }

        return $subtotal;
    }
}
