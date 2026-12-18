<?php

namespace App\Actions\Storefront\Review;

use App\Enums\Catalog\ReviewStatus;
use App\Enums\Order\OrderStatus;
use App\Enums\Order\PaymentStatus;
use App\Models\Auth\User;
use App\Models\Catalog\Product;
use App\Models\Catalog\Review;
use App\Models\Catalog\ReviewImage;
use App\Models\Order\OrderItem;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Creates a customer product review with server-side purchase verification.
 */
class SubmitReviewAction
{
    /**
     * @param  array<string, mixed>  $data
     */
    public function execute(Product $product, User $customer, array $data): Review
    {
        if (! $product->is_active) {
            throw ValidationException::withMessages([
                'product' => ['Reviews cannot be submitted for unavailable products.'],
            ]);
        }

        $requestedOrderId = isset($data['order_id']) ? (int) $data['order_id'] : null;

        return DB::transaction(function () use ($product, $customer, $data, $requestedOrderId): Review {
            $existing = Review::query()
                ->withTrashed()
                ->where('product_id', $product->id)
                ->where('user_id', $customer->id)
                ->lockForUpdate()
                ->first();

            if ($existing && ! $existing->trashed()) {
                throw ValidationException::withMessages([
                    'review' => ['You have already reviewed this product.'],
                ]);
            }

            $eligibleItem = $this->resolveEligibleOrderItem($customer, $product, $requestedOrderId);

            if ($requestedOrderId !== null && $eligibleItem === null) {
                throw ValidationException::withMessages([
                    'order_id' => ['Selected order is not eligible for reviewing this product.'],
                ]);
            }

            $attributes = [
                'product_id' => $product->id,
                'user_id' => $customer->id,
                'order_id' => $eligibleItem?->order_id,
                'order_item_id' => $eligibleItem?->id,
                'rating' => (int) $data['rating'],
                'title' => trim((string) $data['title']),
                'body' => trim((string) $data['body']),
                'skin_type' => $this->nullableTrim($data['skin_type'] ?? null),
                'shade' => $this->nullableTrim($data['shade'] ?? null),
                'is_approved' => false,
                'status' => ReviewStatus::Pending->value,
                'is_verified_purchase' => $eligibleItem !== null,
                'rejection_reason' => null,
                'moderated_by' => null,
                'moderated_at' => null,
            ];

            if ($existing) {
                $existing->restore();
                $existing->update($attributes);
                $review = $existing;
                $review->images()->delete();
            } else {
                $review = Review::query()->create($attributes);
            }

            $photos = is_array($data['photos'] ?? null) ? array_values($data['photos']) : [];
            foreach ($photos as $index => $photoUrl) {
                ReviewImage::query()->create([
                    'review_id' => $review->id,
                    'path' => (string) $photoUrl,
                    'sort_order' => $index,
                ]);
            }

            return $review->load(['user:id,name', 'images', 'product:id,name,slug']);
        });
    }

    public function resolveEligibleOrderItem(User $customer, Product $product, ?int $orderId = null): ?OrderItem
    {
        $query = OrderItem::query()
            ->where('product_id', $product->id)
            ->whereHas('order', function ($orderQuery) use ($customer, $orderId): void {
                $orderQuery
                    ->where('user_id', $customer->id)
                    ->whereNotIn('status', OrderStatus::cancelledValues())
                    ->whereNotIn('payment_status', [PaymentStatus::Failed->value, PaymentStatus::Refunded->value])
                    ->where(function ($eligible) {
                        $eligible
                            ->where('payment_status', PaymentStatus::Paid->value)
                            ->orWhereIn('status', [
                                OrderStatus::Confirmed->value,
                                OrderStatus::Processing->value,
                                OrderStatus::Shipped->value,
                                OrderStatus::Delivered->value,
                            ]);
                    });

                if ($orderId !== null) {
                    $orderQuery->where('id', $orderId);
                }
            })
            ->latest('id');

        return $query->first();
    }

    private function nullableTrim(mixed $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }
        $trimmed = trim($value);

        return $trimmed === '' ? null : $trimmed;
    }
}
