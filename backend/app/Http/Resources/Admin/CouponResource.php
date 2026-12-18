<?php

namespace App\Http\Resources\Admin;

use App\Models\Order\Coupon;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Coupon */
class CouponResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $now = now();
        $status = 'active';
        if (! $this->is_active) {
            $status = 'inactive';
        } elseif ($this->ends_at && $this->ends_at->isPast()) {
            $status = 'expired';
        } elseif ($this->starts_at && $this->starts_at->isFuture()) {
            $status = 'upcoming';
        }

        return [
            'id' => $this->id,
            'code' => $this->code,
            'name' => $this->name,
            'type' => $this->type,
            'value' => (float) $this->value,
            'min_order_amount' => $this->min_order_amount !== null ? (float) $this->min_order_amount : null,
            'max_discount_amount' => $this->max_discount_amount !== null ? (float) $this->max_discount_amount : null,
            'usage_limit' => $this->usage_limit !== null ? (int) $this->usage_limit : null,
            'usage_count' => (int) $this->usage_count,
            'per_user_limit' => $this->per_user_limit !== null ? (int) $this->per_user_limit : null,
            'is_active' => (bool) $this->is_active,
            'starts_at' => $this->starts_at?->toISOString(),
            'ends_at' => $this->ends_at?->toISOString(),
            'status_label' => $status,
            'usages_count' => $this->whenCounted('usages'),
            'orders_count' => $this->whenCounted('orders'),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
