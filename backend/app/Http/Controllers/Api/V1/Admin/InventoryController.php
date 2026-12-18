<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Actions\Admin\Inventory\AdjustInventoryAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AdjustInventoryRequest;
use App\Http\Resources\Admin\InventoryItemResource;
use App\Http\Resources\Admin\StockMovementResource;
use App\Models\Auth\User;
use App\Models\Catalog\Inventory;
use App\Models\Catalog\StockMovement;
use App\Support\ApiResponse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class InventoryController extends Controller
{
    public function __construct(
        private readonly AdjustInventoryAction $adjustInventory,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $search = trim((string) $request->query('search', ''));
        $stockStatus = trim((string) $request->query('stock_status', ''));
        $perPage = min(max((int) $request->query('per_page', 20), 5), 100);

        $query = Inventory::query()
            ->whereHas('product')
            ->with([
                'product:id,name,slug,sku,is_active',
                'variant:id,sku,name,is_active',
            ])
            ->orderBy('product_id')
            ->orderBy('id');

        if ($search !== '') {
            $like = DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';
            $query->where(function (Builder $builder) use ($search, $like): void {
                $builder
                    ->whereHas('product', function (Builder $productQuery) use ($search, $like): void {
                        $productQuery
                            ->where('name', $like, "%{$search}%")
                            ->orWhere('sku', $like, "%{$search}%");
                    })
                    ->orWhereHas('variant', function (Builder $variantQuery) use ($search, $like): void {
                        $variantQuery
                            ->where('name', $like, "%{$search}%")
                            ->orWhere('sku', $like, "%{$search}%");
                    });
            });
        }

        if ($stockStatus === 'out_of_stock') {
            $query->whereRaw('(quantity - reserved_quantity) <= 0');
        } elseif ($stockStatus === 'low_stock') {
            $query
                ->whereRaw('(quantity - reserved_quantity) > 0')
                ->whereRaw('(quantity - reserved_quantity) <= low_stock_threshold');
        } elseif ($stockStatus === 'in_stock') {
            $query->whereRaw('(quantity - reserved_quantity) > low_stock_threshold');
        }

        $paginator = $query->paginate($perPage);

        return ApiResponse::success([
            'items' => InventoryItemResource::collection($paginator->items())->resolve(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ], 'Inventory retrieved');
    }

    public function movements(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->query('per_page', 20), 5), 100);

        $query = StockMovement::query()
            ->with([
                'product:id,name,sku',
                'variant:id,name,sku',
                'actor:id,name,email',
            ])
            ->when($request->filled('inventory_id'), fn (Builder $q) => $q->where('inventory_id', (int) $request->query('inventory_id')))
            ->when($request->filled('product_id'), fn (Builder $q) => $q->where('product_id', (int) $request->query('product_id')))
            ->when($request->filled('type'), fn (Builder $q) => $q->where('type', (string) $request->query('type')))
            ->latest('id');

        $paginator = $query->paginate($perPage);

        return ApiResponse::success([
            'items' => StockMovementResource::collection($paginator->items())->resolve(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ], 'Stock movements retrieved');
    }

    public function adjust(AdjustInventoryRequest $request, Inventory $inventory): JsonResponse
    {
        /** @var User $admin */
        $admin = $request->user('api');
        $result = $this->adjustInventory->execute($inventory, $request->validated(), $admin, $request->ip());

        return ApiResponse::success([
            'inventory' => new InventoryItemResource($result['inventory']),
            'movement' => new StockMovementResource($result['movement']),
        ], 'Inventory adjusted');
    }
}
