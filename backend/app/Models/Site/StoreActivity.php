<?php

namespace App\Models\Site;

use Illuminate\Database\Eloquent\Model;

class StoreActivity extends Model
{
    protected $fillable = [
        'title_en',
        'title_km',
        'description_en',
        'description_km',
        'image_url',
        'cloudinary_public_id',
        'activity_type',
        'location',
        'activity_date',
        'link_url',
        'is_active',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'sort_order' => 'integer',
            'activity_date' => 'immutable_date',
        ];
    }

    /**
     * Public serialization intentionally excludes internal asset IDs and timestamps.
     *
     * @return array<string, int|string|bool|null>
     */
    public function toPublicArray(): array
    {
        return [
            'id' => $this->id,
            'title_en' => $this->title_en,
            'title_km' => $this->title_km,
            'description_en' => $this->description_en,
            'description_km' => $this->description_km,
            'image_url' => $this->image_url,
            'activity_type' => $this->activity_type,
            'location' => $this->location,
            'activity_date' => $this->activity_date?->toDateString(),
            'link_url' => $this->link_url,
            'sort_order' => $this->sort_order,
        ];
    }
}
