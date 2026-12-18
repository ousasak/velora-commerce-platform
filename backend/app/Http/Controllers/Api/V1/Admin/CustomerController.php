<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Enums\Auth\RoleSlug;
use App\Enums\Order\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateCustomerRequest;
use App\Http\Resources\Admin\CustomerResource;
use App\Models\Auth\User;
use App\Support\ApiResponse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CustomerController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = [
            'search' => trim((string) $request->query('search', '')),
        ];

        if ($request->filled('is_active')) {
            $filters['is_active'] = filter_var($request->query('is_active'), FILTER_VALIDATE_BOOLEAN);
        }

        $perPage = min(max((int) $request->query('per_page', 15), 5), 50);
        $cancelledStatuses = OrderStatus::cancelledValues();

        $query = User::query()
            ->whereHas(
                'roles',
                fn (Builder $roleQuery) => $roleQuery->where('slug', RoleSlug::Customer->value)
            )
            ->with(['roles:id,name,slug'])
            ->withCount(['orders', 'addresses'])
            ->withSum([
                'orders as total_spent' => fn (Builder $orderQuery) => $orderQuery->whereNotIn('status', $cancelledStatuses),
            ], 'grand_total');

        if ($filters['search'] !== '') {
            $search = $filters['search'];
            $like = DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';
            $query->where(function (Builder $builder) use ($search, $like): void {
                $builder
                    ->where('name', $like, "%{$search}%")
                    ->orWhere('email', $like, "%{$search}%")
                    ->orWhere('phone', $like, "%{$search}%");
            });
        }

        if (array_key_exists('is_active', $filters)) {
            $query->where('is_active', (bool) $filters['is_active']);
        }

        $sortBy = (string) $request->query('sort_by', '');
        $sortDir = strtolower((string) $request->query('sort_dir', 'asc')) === 'desc' ? 'desc' : 'asc';

        match ($sortBy) {
            'name' => $query->orderBy('name', $sortDir)->orderByDesc('id'),
            'is_active' => $query->orderBy('is_active', $sortDir)->orderByDesc('id'),
            'created_at' => $query->orderBy('created_at', $sortDir)->orderByDesc('id'),
            'orders_count' => $query->orderBy('orders_count', $sortDir)->orderByDesc('id'),
            'total_spent' => $query->orderByRaw("total_spent {$sortDir} NULLS LAST")->orderByDesc('id'),
            default => $query->latest('id'),
        };

        $paginator = $query->paginate($perPage);

        return ApiResponse::success([
            'items' => CustomerResource::collection($paginator->items()),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ], 'Customers retrieved');
    }

    public function show(User $customer): JsonResponse
    {
        $this->ensureCustomer($customer);

        return ApiResponse::success([
            'customer' => new CustomerResource($this->loadAdminDetails($customer)),
        ], 'Customer retrieved');
    }

    public function update(UpdateCustomerRequest $request, User $customer): JsonResponse
    {
        $this->ensureCustomer($customer);

        $customer->update($request->validated());

        return ApiResponse::success([
            'customer' => new CustomerResource($this->loadAdminDetails($customer)),
        ], 'Customer updated');
    }

    private function ensureCustomer(User $customer): void
    {
        if (! $customer->hasRole(RoleSlug::Customer->value)) {
            abort(404, 'Customer not found.');
        }
    }

    private function loadAdminDetails(User $customer): User
    {
        $cancelledStatuses = OrderStatus::cancelledValues();

        $customer->load([
            'roles:id,name,slug',
            'addresses',
            'orders' => fn ($query) => $query->latest('id')->limit(20),
        ]);
        $customer->loadCount(['orders', 'addresses']);
        $customer->loadSum([
            'orders as total_spent' => fn (Builder $query) => $query->whereNotIn('status', $cancelledStatuses),
        ], 'grand_total');

        return $customer;
    }
}
