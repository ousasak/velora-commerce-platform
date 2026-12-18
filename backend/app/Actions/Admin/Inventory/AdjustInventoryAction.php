<?php

namespace App\Actions\Admin\Inventory;

use App\Models\Admin\AdminActivityLog;
use App\Models\Auth\User;
use App\Models\Catalog\Inventory;
use App\Models\Catalog\Product;
use App\Models\Catalog\ProductVariant;
use App\Models\Catalog\StockMovement;
use App\Support\CatalogCache;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Safely adjusts inventory rows using row locking compatible with checkout stock locks.
 */
class AdjustInventoryAction
{
    /**
     * @param  array{type: string, quantity: int, low_stock_threshold?: ?int, reason: string}  $data
     * @return array{inventory: Inventory, movement: StockMovement}
     */
    public function execute(Inventory $inventory, array $data, User $admin, ?string $ipAddress = null): array
    {
        $type = (string) $data['type'];
        $inputQuantity = (int) $data['quantity'];
        $reason = trim((string) $data['reason']);

        $result = DB::transaction(function () use ($inventory, $type, $inputQuantity, $data, $reason, $admin, $ipAddress): array {
            // Lock product -> variant -> inventory in the exact same order as checkout to prevent deadlocks.
            /** @var Product $product */
            $product = Product::query()
                ->where('id', $inventory->product_id)
                ->lockForUpdate()
                ->firstOrFail();

            $variant = null;
            if ($inventory->product_variant_id !== null) {
                $variant = ProductVariant::query()
                    ->where('id', $inventory->product_variant_id)
                    ->lockForUpdate()
                    ->first();
            }

            /** @var Inventory $lockedInventory */
            $lockedInventory = Inventory::query()
                ->where('id', $inventory->id)
                ->lockForUpdate()
                ->firstOrFail();

            $beforeQuantity = (int) $lockedInventory->quantity;
            $reserved = (int) $lockedInventory->reserved_quantity;

            $afterQuantity = match ($type) {
                'stock_in' => $beforeQuantity + $inputQuantity,
                'stock_out' => $beforeQuantity - $inputQuantity,
                default => $inputQuantity,
            };

            if ($afterQuantity < 0 || $afterQuantity < $reserved) {
                throw ValidationException::withMessages([
                    'quantity' => ['Stock cannot be reduced below zero or reserved quantity.'],
                ]);
            }

            $delta = $afterQuantity - $beforeQuantity;

            $updates = ['quantity' => $afterQuantity];
            if (array_key_exists('low_stock_threshold', $data) && $data['low_stock_threshold'] !== null) {
                $updates['low_stock_threshold'] = (int) $data['low_stock_threshold'];
            }

            $lockedInventory->update($updates);
            $available = max(0, $afterQuantity - $reserved);

            if ($variant) {
                $variant->update(['stock_quantity' => $available]);
                $totalRemaining = (int) ProductVariant::query()
                    ->where('product_id', $product->id)
                    ->where('is_active', true)
                    ->sum('stock_quantity');
                $product->update(['stock_quantity' => max(0, $totalRemaining)]);
            } else {
                $product->update(['stock_quantity' => $available]);
            }

            $movement = StockMovement::query()->create([
                'inventory_id' => $lockedInventory->id,
                'product_id' => $product->id,
                'product_variant_id' => $variant?->id,
                'user_id' => $admin->id,
                'type' => $type,
                'quantity_before' => $beforeQuantity,
                'quantity_delta' => $delta,
                'quantity_after' => $afterQuantity,
                'reason' => $reason,
                'meta' => [
                    'available_after' => $available,
                    'low_stock_threshold' => (int) $lockedInventory->low_stock_threshold,
                ],
            ]);

            AdminActivityLog::query()->create([
                'user_id' => $admin->id,
                'action' => 'inventory.adjusted',
                'subject_type' => Inventory::class,
                'subject_id' => $lockedInventory->id,
                'properties' => [
                    'product_id' => $product->id,
                    'product_variant_id' => $variant?->id,
                    'type' => $type,
                    'quantity_before' => $beforeQuantity,
                    'quantity_delta' => $delta,
                    'quantity_after' => $afterQuantity,
                    'reason' => $reason,
                ],
                'ip_address' => $ipAddress,
            ]);

            return [
                'inventory' => $lockedInventory->fresh([
                    'product:id,name,slug,sku,is_active',
                    'variant:id,sku,name,is_active',
                ]) ?? $lockedInventory,
                'movement' => $movement->load([
                    'product:id,name,sku',
                    'variant:id,name,sku',
                    'actor:id,name,email',
                ]),
            ];
        });

        CatalogCache::bust();

        return $result;
    }
}
