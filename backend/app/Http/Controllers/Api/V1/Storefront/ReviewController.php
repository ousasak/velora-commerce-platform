<?php

namespace App\Http\Controllers\Api\V1\Storefront;

use App\Actions\Catalog\RecalculateProductRatingAction;
use App\Actions\Storefront\Review\SubmitReviewAction;
use App\Actions\Storefront\Review\UpdateCustomerReviewAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Storefront\StoreReviewRequest;
use App\Http\Requests\Storefront\UpdateReviewRequest;
use App\Http\Resources\Catalog\ReviewResource;
use App\Models\Auth\User;
use App\Models\Catalog\Product;
use App\Models\Catalog\Review;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReviewController extends Controller
{
    public function __construct(
        private readonly SubmitReviewAction $submitReview,
        private readonly UpdateCustomerReviewAction $updateCustomerReview,
        private readonly RecalculateProductRatingAction $ratingSummary,
    ) {}

    public function index(Request $request, string $productKey): JsonResponse
    {
        $product = $this->resolveActiveProduct($productKey);
        if (! $product) {
            return ApiResponse::error('Product not found.', 404);
        }

        $perPage = min(max((int) $request->query('per_page', 10), 1), 30);

        $paginator = Review::query()
            ->where('product_id', $product->id)
            ->approved()
            ->with(['user:id,name', 'images'])
            ->latest('id')
            ->paginate($perPage);

        $viewer = auth('api')->user();
        $myReview = null;
        $hasEligiblePurchase = false;

        if ($viewer instanceof User) {
            $own = Review::query()
                ->where('product_id', $product->id)
                ->where('user_id', $viewer->id)
                ->with(['user:id,name', 'images'])
                ->first();

            if ($own) {
                $myReview = (new ReviewResource($own))->resolve();
            }

            $hasEligiblePurchase = $this->submitReview->resolveEligibleOrderItem($viewer, $product) !== null;
        }

        return ApiResponse::success([
            'items' => ReviewResource::collection($paginator->items())->resolve(),
            'rating_summary' => $this->ratingSummary->summaryForProduct($product),
            'my_review' => $myReview,
            'has_eligible_purchase' => $hasEligiblePurchase,
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ], 'Product reviews retrieved');
    }

    public function store(StoreReviewRequest $request, string $productKey): JsonResponse
    {
        $product = $this->resolveActiveProduct($productKey);
        if (! $product) {
            return ApiResponse::error('Product not found.', 404);
        }

        /** @var User $customer */
        $customer = $request->user('api');
        $review = $this->submitReview->execute($product, $customer, $request->validated());

        return ApiResponse::success([
            'review' => new ReviewResource($review),
        ], 'Review submitted and awaiting moderation', 201);
    }

    public function update(UpdateReviewRequest $request, Review $review): JsonResponse
    {
        /** @var User $customer */
        $customer = $request->user('api');
        $updated = $this->updateCustomerReview->execute($review, $customer, $request->validated());

        return ApiResponse::success([
            'review' => new ReviewResource($updated),
        ], 'Review updated and submitted for moderation');
    }

    public function myReviews(Request $request): JsonResponse
    {
        /** @var User $customer */
        $customer = $request->user('api');
        $perPage = min(max((int) $request->query('per_page', 15), 1), 50);

        $paginator = Review::query()
            ->where('user_id', $customer->id)
            ->with(['product:id,name,slug', 'user:id,name', 'images'])
            ->latest('id')
            ->paginate($perPage);

        return ApiResponse::success([
            'items' => ReviewResource::collection($paginator->items())->resolve(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ], 'Customer reviews retrieved');
    }

    private function resolveActiveProduct(string $productKey): ?Product
    {
        return Product::query()
            ->where('is_active', true)
            ->where(function ($query) use ($productKey): void {
                if (ctype_digit($productKey)) {
                    $query->where('id', (int) $productKey);
                } else {
                    $query->where('slug', $productKey);
                }
            })
            ->first();
    }
}
