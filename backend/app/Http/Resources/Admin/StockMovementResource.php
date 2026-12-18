<?php

namespace App\Http\Resources\Admin;

use App\Models\Catalog\StockMovement;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin StockMovement */
class StockMovementResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'inventory_id' => $this->inventory_id,
            'product_id' => $this->product_id,
            'product_variant_id' => $this->product_variant_id,
            'order_id' => $this->order_id,
            'type' => $this->type,
            'quantity_before' => (int) $this->quantity_before,
            'quantity_delta' => (int) $this->quantity_delta,
            'quantity_after' => (int) $this->quantity_after,
            'reason' => $this->reason,
            'product' => $this->whenLoaded('product', fn () => $this->product ? [
                'id' => $this->product->id,
                'name' => $this->product->name,
                'sku' => $this->product->sku,
            ] : null),
            'variant' => $this->whenLoaded('variant', fn () => $this->variant ? [
                'id' => $this->variant->id,
                'name' => $this->variant->name,
                'sku' => $this->variant->sku,
            ] : null),
            'actor' => $this->whenLoaded('actor', fn () => $this->actor ? [
                'id' => $this->actor->id,
                'name' => $this->actor->name,
                'email' => $this->actor->email,
            ] : null),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
