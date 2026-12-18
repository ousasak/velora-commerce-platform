<?php

namespace App\Http\Resources\Admin;

use App\Models\Catalog\Inventory;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Inventory */
class InventoryItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $available = $this->availableQuantity();
        $threshold = max(0, (int) $this->low_stock_threshold);

        $stockStatus = 'in_stock';
        if ($available <= 0) {
            $stockStatus = 'out_of_stock';
        } elseif ($available <= $threshold) {
            $stockStatus = 'low_stock';
        }

        return [
            'id' => $this->id,
            'product_id' => $this->product_id,
            'product_variant_id' => $this->product_variant_id,
            'product' => $this->whenLoaded('product', fn () => $this->product ? [
                'id' => $this->product->id,
                'name' => $this->product->name,
                'slug' => $this->product->slug,
                'sku' => $this->product->sku,
                'is_active' => (bool) $this->product->is_active,
            ] : null),
            'variant' => $this->whenLoaded('variant', fn () => $this->variant ? [
                'id' => $this->variant->id,
                'sku' => $this->variant->sku,
                'name' => $this->variant->name,
                'is_active' => (bool) $this->variant->is_active,
            ] : null),
            'quantity' => (int) $this->quantity,
            'reserved_quantity' => (int) $this->reserved_quantity,
            'available_quantity' => $available,
            'low_stock_threshold' => $threshold,
            'stock_status' => $stockStatus,
            'warehouse' => $this->warehouse,
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
