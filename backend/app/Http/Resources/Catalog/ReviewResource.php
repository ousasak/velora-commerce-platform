<?php

namespace App\Http\Resources\Catalog;

use App\Models\Catalog\Review;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Review */
class ReviewResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $viewer = auth('api')->user();
        $isOwner = $viewer !== null && (int) $viewer->id === (int) $this->user_id;
        $isAdminRoute = $request->is('api/v1/admin/*');

        return [
            'id' => $this->id,
            'product_id' => $this->product_id,
            'product' => $this->whenLoaded('product', fn () => $this->product ? [
                'id' => $this->product->id,
                'name' => $this->product->name,
                'slug' => $this->product->slug,
            ] : null),
            'user_id' => $this->user_id,
            'author_name' => $this->whenLoaded('user', fn () => $this->user?->name ?? 'Customer'),
            'author_email' => $this->when($isAdminRoute && $this->relationLoaded('user'), fn () => $this->user?->email),
            'order_id' => $this->when($isAdminRoute || $isOwner, $this->order_id),
            'order_item_id' => $this->when($isAdminRoute || $isOwner, $this->order_item_id),
            'rating' => (int) $this->rating,
            'title' => $this->title,
            'body' => $this->body,
            'skin_type' => $this->skin_type,
            'shade' => $this->shade,
            'status' => $this->status ?? ($this->is_approved ? 'approved' : 'pending'),
            'is_approved' => (bool) $this->is_approved,
            'is_verified_purchase' => (bool) $this->is_verified_purchase,
            'rejection_reason' => $this->when($isAdminRoute || $isOwner, $this->rejection_reason),
            'moderated_at' => $this->when($isAdminRoute || $isOwner, $this->moderated_at?->toISOString()),
            'moderator' => $this->when($isAdminRoute && $this->relationLoaded('moderator'), fn () => $this->moderator ? [
                'id' => $this->moderator->id,
                'name' => $this->moderator->name,
            ] : null),
            'images' => $this->whenLoaded('images', fn () => $this->images->map(fn ($img) => [
                'id' => $img->id,
                'path' => $img->path,
                'sort_order' => (int) $img->sort_order,
            ])->values()->all()),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
