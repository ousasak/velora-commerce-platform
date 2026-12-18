<?php

namespace App\Http\Resources\Customer;

use App\Actions\Admin\Order\UpdateOrderStatusAction;
use App\Http\Resources\Order\PaymentResource;
use App\Models\Order\Order;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Order */
class OrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $isAdminRoute = $request->is('api/v1/admin/*');

        return [
            'id' => $this->id,
            'order_number' => $this->order_number,
            'user_id' => $this->user_id,
            'customer_name' => $this->customer_name ?? ($this->shipping_address['full_name'] ?? null),
            'status' => $this->status,
            'allowed_transitions' => $this->when($isAdminRoute, fn () => UpdateOrderStatusAction::allowedNextStatuses((string) $this->status)),
            'payment_status' => $this->payment_status,
            'payment_method' => $this->payment_method ?? 'cash_on_delivery',
            'currency' => $this->currency,
            'subtotal' => (float) $this->subtotal,
            'discount_total' => (float) $this->discount_total,
            'shipping_total' => (float) $this->shipping_total,
            'shipping_method' => $this->shipping_method ?? 'standard',
            'tax_total' => (float) $this->tax_total,
            'grand_total' => (float) $this->grand_total,
            'customer_email' => $this->customer_email,
            'customer_phone' => $this->customer_phone,
            'billing_address' => $this->billing_address,
            'shipping_address' => $this->shipping_address,
            'notes' => $this->notes,
            'placed_at' => $this->placed_at,
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
            'coupon' => $this->whenLoaded('coupon', fn () => $this->coupon ? [
                'code' => $this->coupon->code,
                'name' => $this->coupon->name,
                'type' => $this->coupon->type,
                'value' => (float) $this->coupon->value,
            ] : null),
            'customer' => $this->whenLoaded('user', fn () => $this->user ? [
                'id' => $this->user->id,
                'name' => $this->user->name,
                'email' => $this->user->email,
                'phone' => $this->user->phone,
            ] : null),
            'items' => $this->whenLoaded('items', fn () => $this->items->map(fn ($item) => [
                'id' => $item->id,
                'product_id' => $item->product_id,
                'product_variant_id' => $item->product_variant_id,
                'product_name' => $item->product_name,
                'variant_name' => $item->variant_name ?? ($item->options['variant_name'] ?? null),
                'sku' => $item->sku,
                'quantity' => (int) $item->quantity,
                'unit_price' => (float) $item->unit_price,
                'discount_amount' => (float) ($item->discount_amount ?? 0),
                'total_price' => (float) $item->total_price,
                'options' => $item->options,
            ])->values()),
            'payments' => $this->whenLoaded('payments', fn () => PaymentResource::collection($this->payments)->resolve()),
            'status_histories' => $this->whenLoaded('statusHistories', fn () => $this->statusHistories->map(fn ($history) => [
                'id' => $history->id,
                'from_status' => $history->from_status,
                'to_status' => $history->to_status,
                'reason' => $history->reason,
                'changed_by' => $history->relationLoaded('changer') && $history->changer ? [
                    'id' => $history->changer->id,
                    'name' => $history->changer->name,
                ] : null,
                'created_at' => $history->created_at?->toISOString(),
            ])->values()->all()),
            'stock_restored_at' => $this->when($isAdminRoute, fn () => $this->stock_restored_at?->toISOString()),
            'shipments' => $this->whenLoaded('shipments', fn () => $this->shipments->map(fn ($shipment) => [
                'id' => $shipment->id,
                'carrier' => $shipment->carrier,
                'service' => $shipment->service,
                'status' => $shipment->status,
                'cost' => (float) $shipment->cost,
                'tracking_number' => $shipment->tracking_number,
            ])->values()),
            'items_count' => $this->whenCounted('items'),
        ];
    }
}
