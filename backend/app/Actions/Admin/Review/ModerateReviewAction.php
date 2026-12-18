<?php

namespace App\Actions\Admin\Review;

use App\Actions\Catalog\RecalculateProductRatingAction;
use App\Enums\Catalog\ReviewStatus;
use App\Models\Admin\AdminActivityLog;
use App\Models\Auth\User;
use App\Models\Catalog\Review;
use Illuminate\Support\Facades\DB;

/**
 * Moderates customer product reviews and refreshes cached product ratings.
 */
class ModerateReviewAction
{
    public function __construct(
        private readonly RecalculateProductRatingAction $recalculateRating,
    ) {}

    public function approve(Review $review, User $admin, ?string $ipAddress = null): Review
    {
        return DB::transaction(function () use ($review, $admin, $ipAddress): Review {
            /** @var Review $locked */
            $locked = Review::query()
                ->where('id', $review->id)
                ->with('product')
                ->lockForUpdate()
                ->firstOrFail();

            $previousStatus = $locked->status ?? ($locked->is_approved ? ReviewStatus::Approved->value : ReviewStatus::Pending->value);

            $locked->update([
                'is_approved' => true,
                'status' => ReviewStatus::Approved->value,
                'rejection_reason' => null,
                'moderated_by' => $admin->id,
                'moderated_at' => now(),
            ]);

            if ($locked->product) {
                $this->recalculateRating->execute($locked->product);
            }

            AdminActivityLog::query()->create([
                'user_id' => $admin->id,
                'action' => 'review.approved',
                'subject_type' => Review::class,
                'subject_id' => $locked->id,
                'properties' => [
                    'product_id' => $locked->product_id,
                    'previous_status' => $previousStatus,
                    'new_status' => ReviewStatus::Approved->value,
                ],
                'ip_address' => $ipAddress,
            ]);

            return $locked->fresh(['product:id,name,slug', 'user:id,name,email', 'moderator:id,name', 'images']) ?? $locked;
        });
    }

    public function reject(Review $review, User $admin, string $reason, ?string $ipAddress = null): Review
    {
        $cleanReason = trim($reason);

        return DB::transaction(function () use ($review, $admin, $cleanReason, $ipAddress): Review {
            /** @var Review $locked */
            $locked = Review::query()
                ->where('id', $review->id)
                ->with('product')
                ->lockForUpdate()
                ->firstOrFail();

            $previousStatus = $locked->status ?? ($locked->is_approved ? ReviewStatus::Approved->value : ReviewStatus::Pending->value);

            $locked->update([
                'is_approved' => false,
                'status' => ReviewStatus::Rejected->value,
                'rejection_reason' => $cleanReason,
                'moderated_by' => $admin->id,
                'moderated_at' => now(),
            ]);

            if ($locked->product) {
                $this->recalculateRating->execute($locked->product);
            }

            AdminActivityLog::query()->create([
                'user_id' => $admin->id,
                'action' => 'review.rejected',
                'subject_type' => Review::class,
                'subject_id' => $locked->id,
                'properties' => [
                    'product_id' => $locked->product_id,
                    'previous_status' => $previousStatus,
                    'new_status' => ReviewStatus::Rejected->value,
                    'reason' => $cleanReason,
                ],
                'ip_address' => $ipAddress,
            ]);

            return $locked->fresh(['product:id,name,slug', 'user:id,name,email', 'moderator:id,name', 'images']) ?? $locked;
        });
    }
}
