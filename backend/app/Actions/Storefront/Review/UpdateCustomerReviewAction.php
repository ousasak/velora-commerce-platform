<?php

namespace App\Actions\Storefront\Review;

use App\Actions\Catalog\RecalculateProductRatingAction;
use App\Enums\Catalog\ReviewStatus;
use App\Models\Auth\User;
use App\Models\Catalog\Review;
use App\Models\Catalog\ReviewImage;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\DB;

/**
 * Allows the review author to edit their review and re-submits it for moderation.
 */
class UpdateCustomerReviewAction
{
    public function __construct(
        private readonly RecalculateProductRatingAction $recalculateRating,
    ) {}

    /**
     * @param  array<string, mixed>  $data
     */
    public function execute(Review $review, User $customer, array $data): Review
    {
        if ((int) $review->user_id !== (int) $customer->id) {
            throw new AuthorizationException('You do not own this review.');
        }

        return DB::transaction(function () use ($review, $data): Review {
            /** @var Review $locked */
            $locked = Review::query()
                ->where('id', $review->id)
                ->lockForUpdate()
                ->firstOrFail();

            $wasApproved = $locked->is_approved || $locked->status === ReviewStatus::Approved->value;

            $updates = [
                'is_approved' => false,
                'status' => ReviewStatus::Pending->value,
                'rejection_reason' => null,
                'moderated_by' => null,
                'moderated_at' => null,
            ];

            if (array_key_exists('rating', $data)) {
                $updates['rating'] = (int) $data['rating'];
            }
            if (array_key_exists('title', $data)) {
                $updates['title'] = trim((string) $data['title']);
            }
            if (array_key_exists('body', $data)) {
                $updates['body'] = trim((string) $data['body']);
            }
            if (array_key_exists('skin_type', $data)) {
                $updates['skin_type'] = is_string($data['skin_type']) && trim($data['skin_type']) !== ''
                    ? trim($data['skin_type'])
                    : null;
            }
            if (array_key_exists('shade', $data)) {
                $updates['shade'] = is_string($data['shade']) && trim($data['shade']) !== ''
                    ? trim($data['shade'])
                    : null;
            }

            $locked->update($updates);

            if (array_key_exists('photos', $data)) {
                $locked->images()->delete();
                $photos = is_array($data['photos']) ? array_values($data['photos']) : [];
                foreach ($photos as $index => $photoUrl) {
                    ReviewImage::query()->create([
                        'review_id' => $locked->id,
                        'path' => (string) $photoUrl,
                        'sort_order' => $index,
                    ]);
                }
            }

            if ($wasApproved && $locked->product) {
                $this->recalculateRating->execute($locked->product);
            }

            return $locked->fresh(['user:id,name', 'images', 'product:id,name,slug']) ?? $locked;
        });
    }
}
