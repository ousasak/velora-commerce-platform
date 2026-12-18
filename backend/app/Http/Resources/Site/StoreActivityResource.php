<?php

namespace App\Http\Resources\Site;

use App\Models\Site\StoreActivity;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin StoreActivity
 */
class StoreActivityResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title_en' => $this->title_en,
            'title_km' => $this->title_km,
            'description_en' => $this->description_en,
            'description_km' => $this->description_km,
            'image_url' => $this->image_url,
            'cloudinary_public_id' => $this->cloudinary_public_id,
            'activity_type' => $this->activity_type,
            'location' => $this->location,
            'activity_date' => $this->activity_date?->toDateString(),
            'link_url' => $this->link_url,
            'is_active' => $this->is_active,
            'sort_order' => $this->sort_order,
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
