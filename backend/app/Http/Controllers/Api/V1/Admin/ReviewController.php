<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Actions\Admin\Review\ModerateReviewAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ModerateReviewRequest;
use App\Http\Resources\Catalog\ReviewResource;
use App\Models\Auth\User;
use App\Models\Catalog\Review;
use App\Support\ApiResponse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReviewController extends Controller
{
    public function __construct(
        private readonly ModerateReviewAction $moderateReview,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $status = trim((string) $request->query('status', ''));
        $search = trim((string) $request->query('search', ''));
        $rating = $request->filled('rating') ? (int) $request->query('rating') : null;
        $verifiedOnly = $request->boolean('verified_only');
        $perPage = min(max((int) $request->query('per_page', 15), 5), 50);

        $query = Review::query()
            ->with(['product:id,name,slug', 'user:id,name,email', 'moderator:id,name', 'images'])
            ->latest('id');

        if ($status !== '' && in_array($status, ['pending', 'approved', 'rejected'], true)) {
            $query->where('status', $status);
        }

        if ($rating !== null && $rating >= 1 && $rating <= 5) {
            $query->where('rating', $rating);
        }

        if ($verifiedOnly) {
            $query->where('is_verified_purchase', true);
        }

        if ($search !== '') {
            $like = DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';
            $query->where(function (Builder $builder) use ($search, $like): void {
                $builder
                    ->where('title', $like, "%{$search}%")
                    ->orWhere('body', $like, "%{$search}%")
                    ->orWhereHas('product', fn (Builder $q) => $q->where('name', $like, "%{$search}%"))
                    ->orWhereHas('user', fn (Builder $q) => $q->where('name', $like, "%{$search}%")->orWhere('email', $like, "%{$search}%"));
            });
        }

        $paginator = $query->paginate($perPage);

        return ApiResponse::success([
            'items' => ReviewResource::collection($paginator->items())->resolve(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ], 'Reviews retrieved');
    }

    public function show(Review $review): JsonResponse
    {
        $review->load(['product:id,name,slug', 'user:id,name,email', 'moderator:id,name', 'images']);

        return ApiResponse::success([
            'review' => new ReviewResource($review),
        ], 'Review retrieved');
    }

    public function approve(Request $request, Review $review): JsonResponse
    {
        /** @var User $admin */
        $admin = $request->user('api');
        $updated = $this->moderateReview->approve($review, $admin, $request->ip());

        return ApiResponse::success([
            'review' => new ReviewResource($updated),
        ], 'Review approved');
    }

    public function reject(ModerateReviewRequest $request, Review $review): JsonResponse
    {
        /** @var User $admin */
        $admin = $request->user('api');
        $updated = $this->moderateReview->reject(
            $review,
            $admin,
            $request->validated('reason'),
            $request->ip()
        );

        return ApiResponse::success([
            'review' => new ReviewResource($updated),
        ], 'Review rejected');
    }
}
