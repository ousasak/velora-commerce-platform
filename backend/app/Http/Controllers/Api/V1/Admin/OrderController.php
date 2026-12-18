<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Actions\Admin\Order\UpdateOrderStatusAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateOrderRequest;
use App\Http\Resources\Customer\OrderResource;
use App\Models\Auth\User;
use App\Models\Order\Order;
use App\Support\ApiResponse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class OrderController extends Controller
{
    public function __construct(
        private readonly UpdateOrderStatusAction $updateOrderStatus,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $filters = [
            'search' => trim((string) $request->query('search', '')),
            'status' => $request->filled('status') ? (string) $request->query('status') : '',
            'payment_status' => $request->filled('payment_status') ? (string) $request->query('payment_status') : '',
            'date_from' => $request->filled('date_from') ? (string) $request->query('date_from') : '',
            'date_to' => $request->filled('date_to') ? (string) $request->query('date_to') : '',
        ];

        $perPage = min(max((int) $request->query('per_page', 15), 5), 50);

        $query = Order::query()
            ->with([
                'user:id,name,email,phone',
                'payments:id,order_id,provider,method,payment_reference,status,amount,currency,transaction_id,proof_status,paid_at,expires_at',
            ])
            ->withCount('items');

        if ($filters['search'] !== '') {
            $search = $filters['search'];
            $like = DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';
            $query->where(function (Builder $builder) use ($search, $like): void {
                $builder
                    ->where('order_number', $like, "%{$search}%")
                    ->orWhere('customer_email', $like, "%{$search}%")
                    ->orWhere('customer_phone', $like, "%{$search}%")
                    ->orWhereHas('user', function (Builder $userQuery) use ($search, $like): void {
                        $userQuery
                            ->where('name', $like, "%{$search}%")
                            ->orWhere('email', $like, "%{$search}%");
                    });
            });
        }

        if ($filters['status'] !== '') {
            $query->where('status', $filters['status']);
        }

        if ($filters['payment_status'] !== '') {
            $query->where('payment_status', $filters['payment_status']);
        }

        if ($filters['date_from'] !== '') {
            $query->whereDate('created_at', '>=', $filters['date_from']);
        }

        if ($filters['date_to'] !== '') {
            $query->whereDate('created_at', '<=', $filters['date_to']);
        }

        $sortBy = (string) $request->query('sort_by', '');
        $sortDir = strtolower((string) $request->query('sort_dir', 'asc')) === 'desc' ? 'desc' : 'asc';

        match ($sortBy) {
            'order_number' => $query->orderBy('order_number', $sortDir)->orderByDesc('id'),
            'customer_name' => $query->orderBy('customer_name', $sortDir)->orderByDesc('id'),
            'placed_at' => $query->orderByRaw("COALESCE(placed_at, created_at) {$sortDir}")->orderByDesc('id'),
            'items_count' => $query->orderBy('items_count', $sortDir)->orderByDesc('id'),
            'grand_total' => $query->orderBy('grand_total', $sortDir)->orderByDesc('id'),
            'status' => $query->orderBy('status', $sortDir)->orderByDesc('id'),
            'payment_status' => $query->orderBy('payment_status', $sortDir)->orderByDesc('id'),
            default => $query->latest('id'),
        };

        $paginator = $query->paginate($perPage);

        return ApiResponse::success([
            'items' => OrderResource::collection($paginator->items()),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ], 'Orders retrieved');
    }

    public function show(Order $order): JsonResponse
    {
        $this->loadOrderDetails($order);

        return ApiResponse::success([
            'order' => new OrderResource($order),
        ], 'Order retrieved');
    }

    public function update(UpdateOrderRequest $request, Order $order): JsonResponse
    {
        /** @var User $admin */
        $admin = $request->user('api');
        $updated = $this->updateOrderStatus->execute($order, $request->validated(), $admin, $request->ip());
        $updated->loadCount('items');

        return ApiResponse::success([
            'order' => new OrderResource($updated),
        ], 'Order updated');
    }

    private function loadOrderDetails(Order $order): Order
    {
        return $order->load([
            'user:id,name,email,phone',
            'coupon:id,code,name,type,value',
            'items',
            'payments.transactions',
            'payments.verifier:id,name',
            'statusHistories.changer:id,name',
        ]);
    }
}
