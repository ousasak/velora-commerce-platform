<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Actions\Admin\Coupon\SaveCouponAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreCouponRequest;
use App\Http\Requests\Admin\UpdateCouponRequest;
use App\Http\Resources\Admin\CouponResource;
use App\Models\Auth\User;
use App\Models\Order\Coupon;
use App\Support\ApiResponse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CouponController extends Controller
{
    public function __construct(
        private readonly SaveCouponAction $saveCoupon,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $search = trim((string) $request->query('search', ''));
        $status = trim((string) $request->query('status', ''));
        $perPage = min(max((int) $request->query('per_page', 15), 5), 50);

        $query = Coupon::query()
            ->withCount(['usages', 'orders'])
            ->latest('id');

        if ($search !== '') {
            $like = DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';
            $query->where(function (Builder $builder) use ($search, $like): void {
                $builder
                    ->where('code', $like, "%{$search}%")
                    ->orWhere('name', $like, "%{$search}%");
            });
        }

        if ($status === 'active') {
            $query
                ->where('is_active', true)
                ->where(fn (Builder $q) => $q->whereNull('starts_at')->orWhere('starts_at', '<=', now()))
                ->where(fn (Builder $q) => $q->whereNull('ends_at')->orWhere('ends_at', '>=', now()));
        } elseif ($status === 'inactive') {
            $query->where('is_active', false);
        } elseif ($status === 'expired') {
            $query->whereNotNull('ends_at')->where('ends_at', '<', now());
        } elseif ($status === 'upcoming') {
            $query->where('is_active', true)->whereNotNull('starts_at')->where('starts_at', '>', now());
        }

        $paginator = $query->paginate($perPage);

        return ApiResponse::success([
            'items' => CouponResource::collection($paginator->items())->resolve(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ], 'Coupons retrieved');
    }

    public function store(StoreCouponRequest $request): JsonResponse
    {
        /** @var User $admin */
        $admin = $request->user('api');
        $coupon = $this->saveCoupon->create($request->validated(), $admin, $request->ip());

        return ApiResponse::success([
            'coupon' => new CouponResource($coupon),
        ], 'Coupon created', 201);
    }

    public function show(Coupon $coupon): JsonResponse
    {
        $coupon->loadCount(['usages', 'orders']);

        return ApiResponse::success([
            'coupon' => new CouponResource($coupon),
        ], 'Coupon retrieved');
    }

    public function update(UpdateCouponRequest $request, Coupon $coupon): JsonResponse
    {
        /** @var User $admin */
        $admin = $request->user('api');
        $updated = $this->saveCoupon->update($coupon, $request->validated(), $admin, $request->ip());

        return ApiResponse::success([
            'coupon' => new CouponResource($updated),
        ], 'Coupon updated');
    }

    public function destroy(Request $request, Coupon $coupon): JsonResponse
    {
        /** @var User $admin */
        $admin = $request->user('api');
        $this->saveCoupon->delete($coupon, $admin, $request->ip());

        return ApiResponse::success(null, 'Coupon deleted');
    }
}
