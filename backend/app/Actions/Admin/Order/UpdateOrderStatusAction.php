<?php

namespace App\Actions\Admin\Order;

use App\Enums\Auth\RoleSlug;
use App\Enums\Order\OrderStatus;
use App\Enums\Order\PaymentStatus;
use App\Models\Admin\AdminActivityLog;
use App\Models\Auth\User;
use App\Models\Catalog\Inventory;
use App\Models\Catalog\Product;
use App\Models\Catalog\ProductVariant;
use App\Models\Catalog\StockMovement;
use App\Models\Order\Order;
use App\Models\Order\OrderStatusHistory;
use App\Support\CatalogCache;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Enforces valid fulfillment transitions, payment separation, idempotent stock restoration,
 * and immutable order status audit history inside a locked transaction.
 */
class UpdateOrderStatusAction
{
    /**
     * @var array<string, list<string>>
     */
    private const ALLOWED_TRANSITIONS = [
        OrderStatus::Pending->value => [
            OrderStatus::Confirmed->value,
            OrderStatus::Processing->value,
            OrderStatus::Cancelled->value,
        ],
        OrderStatus::Confirmed->value => [
            OrderStatus::Processing->value,
            OrderStatus::Shipped->value,
            OrderStatus::Cancelled->value,
        ],
        OrderStatus::Processing->value => [
            OrderStatus::Shipped->value,
            OrderStatus::Cancelled->value,
        ],
        OrderStatus::Shipped->value => [
            OrderStatus::Delivered->value,
            OrderStatus::Refunded->value,
        ],
        OrderStatus::Delivered->value => [
            OrderStatus::Refunded->value,
        ],
        OrderStatus::Cancelled->value => [],
        OrderStatus::Canceled->value => [],
        OrderStatus::Refunded->value => [],
    ];

    /**
     * @return list<string>
     */
    public static function allowedNextStatuses(string $currentStatus): array
    {
        return self::ALLOWED_TRANSITIONS[strtolower(trim($currentStatus))] ?? [];
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function execute(Order $order, array $data, User $admin, ?string $ipAddress = null): Order
    {
        $stockRestored = false;

        $updated = DB::transaction(function () use ($order, $data, $admin, $ipAddress, &$stockRestored): Order {
            /** @var Order $lockedOrder */
            $lockedOrder = Order::query()
                ->where('id', $order->id)
                ->with('items')
                ->lockForUpdate()
                ->firstOrFail();

            if (
                array_key_exists('payment_status', $data)
                && $data['payment_status'] !== null
                && (string) $data['payment_status'] !== (string) $lockedOrder->payment_status
            ) {
                throw ValidationException::withMessages([
                    'payment_status' => ['Payment status cannot be modified directly from order status updates. Use verified payment or COD collection actions.'],
                ]);
            }

            $fromStatus = (string) $lockedOrder->status;
            $toStatus = array_key_exists('status', $data) && $data['status'] !== null
                ? (string) $data['status']
                : $fromStatus;
            $reason = isset($data['reason']) && is_string($data['reason']) && trim($data['reason']) !== ''
                ? trim($data['reason'])
                : null;

            $statusChanged = $toStatus !== $fromStatus;

            if ($statusChanged) {
                $allowedNext = self::allowedNextStatuses($fromStatus);
                if (! in_array($toStatus, $allowedNext, true)) {
                    throw ValidationException::withMessages([
                        'status' => [sprintf('Order transition from "%s" to "%s" is not allowed.', $fromStatus, $toStatus)],
                    ]);
                }

                if (in_array($toStatus, [OrderStatus::Cancelled->value, OrderStatus::Refunded->value], true)) {
                    $canCancel = $admin->hasPermission('orders.cancel')
                        || $admin->hasAnyRole([RoleSlug::SuperAdmin->value, RoleSlug::Admin->value]);

                    if (! $canCancel) {
                        throw new AuthorizationException('You do not have permission to cancel or refund orders.');
                    }

                    if ($reason === null) {
                        throw ValidationException::withMessages([
                            'reason' => ['A reason is required when cancelling or refunding an order.'],
                        ]);
                    }

                    if ($toStatus === OrderStatus::Refunded->value && $lockedOrder->payment_status !== PaymentStatus::Paid->value) {
                        throw ValidationException::withMessages([
                            'status' => ['Only paid orders can be marked as refunded.'],
                        ]);
                    }
                }
            }

            $updates = [
                'status' => $toStatus,
            ];
            if (array_key_exists('notes', $data)) {
                $updates['notes'] = $data['notes'];
            }
            if (array_key_exists('customer_phone', $data) && $data['customer_phone'] !== null) {
                $updates['customer_phone'] = $data['customer_phone'];
            }

            if (
                $statusChanged
                && in_array($toStatus, [OrderStatus::Cancelled->value, OrderStatus::Refunded->value], true)
                && $lockedOrder->stock_restored_at === null
            ) {
                $stockRestored = $this->restoreOrderStock($lockedOrder, $admin, $toStatus, $reason);
                $updates['stock_restored_at'] = now();
            }

            $lockedOrder->update($updates);

            if ($statusChanged) {
                OrderStatusHistory::query()->create([
                    'order_id' => $lockedOrder->id,
                    'changed_by' => $admin->id,
                    'from_status' => $fromStatus,
                    'to_status' => $toStatus,
                    'reason' => $reason,
                    'created_at' => now(),
                ]);

                AdminActivityLog::query()->create([
                    'user_id' => $admin->id,
                    'action' => 'order.status_updated',
                    'subject_type' => Order::class,
                    'subject_id' => $lockedOrder->id,
                    'properties' => [
                        'order_number' => $lockedOrder->order_number,
                        'from_status' => $fromStatus,
                        'to_status' => $toStatus,
                        'reason' => $reason,
                        'stock_restored' => $stockRestored,
                    ],
                    'ip_address' => $ipAddress,
                ]);
            }

            return $lockedOrder->fresh([
                'user:id,name,email,phone',
                'items',
                'payments.transactions',
                'payments.verifier:id,name',
                'statusHistories.changer:id,name',
            ]) ?? $lockedOrder;
        });

        if ($stockRestored) {
            CatalogCache::bust();
        }

        return $updated;
    }

    private function restoreOrderStock(Order $order, User $admin, string $toStatus, ?string $reason): bool
    {
        $productIds = $order->items->pluck('product_id')->filter()->unique()->sort()->values()->all();
        if ($productIds === []) {
            return false;
        }

        $variantIds = $order->items->pluck('product_variant_id')->filter()->unique()->sort()->values()->all();

        $products = Product::query()
            ->whereIn('id', $productIds)
            ->orderBy('id')
            ->lockForUpdate()
            ->get()
            ->keyBy('id');

        $variants = $variantIds !== []
            ? ProductVariant::query()
                ->whereIn('id', $variantIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id')
            : collect();

        $inventories = Inventory::query()
            ->whereIn('product_id', $productIds)
            ->orderBy('id')
            ->lockForUpdate()
            ->get();

        $touchedProducts = [];
        $restoredAny = false;

        foreach ($order->items as $item) {
            if (! $item->product_id) {
                continue;
            }
            /** @var ?Product $product */
            $product = $products->get($item->product_id);
            if (! $product || ! $product->track_inventory) {
                continue;
            }

            $qty = max(0, (int) $item->quantity);
            if ($qty === 0) {
                continue;
            }

            /** @var ?Inventory $inventoryRow */
            $inventoryRow = $item->product_variant_id !== null
                ? $inventories->first(fn (Inventory $inv): bool => (int) $inv->product_id === (int) $product->id && (int) $inv->product_variant_id === (int) $item->product_variant_id)
                : $inventories->first(fn (Inventory $inv): bool => (int) $inv->product_id === (int) $product->id && $inv->product_variant_id === null);

            if ($inventoryRow) {
                $before = (int) $inventoryRow->quantity;
                $after = $before + $qty;
                $inventoryRow->update(['quantity' => $after]);

                StockMovement::query()->create([
                    'inventory_id' => $inventoryRow->id,
                    'product_id' => $product->id,
                    'product_variant_id' => $item->product_variant_id,
                    'user_id' => $admin->id,
                    'order_id' => $order->id,
                    'type' => 'order_cancel',
                    'quantity_before' => $before,
                    'quantity_delta' => $qty,
                    'quantity_after' => $after,
                    'reason' => $reason ?: "Stock restored on order {$toStatus} (#{$order->order_number})",
                ]);
            }

            if ($item->product_variant_id !== null) {
                /** @var ?ProductVariant $variant */
                $variant = $variants->get($item->product_variant_id);
                if ($variant) {
                    $newVariantStock = $inventoryRow
                        ? $inventoryRow->availableQuantity()
                        : max(0, (int) $variant->stock_quantity + $qty);
                    $variant->update(['stock_quantity' => $newVariantStock]);
                    $touchedProducts[$product->id] = $product;
                }
            } else {
                $newProductStock = $inventoryRow
                    ? $inventoryRow->availableQuantity()
                    : max(0, (int) $product->stock_quantity + $qty);
                $product->update(['stock_quantity' => $newProductStock]);
            }

            $restoredAny = true;
        }

        foreach ($touchedProducts as $product) {
            $totalRemaining = (int) ProductVariant::query()
                ->where('product_id', $product->id)
                ->where('is_active', true)
                ->sum('stock_quantity');
            $product->update(['stock_quantity' => max(0, $totalRemaining)]);
        }

        return $restoredAny;
    }
}
