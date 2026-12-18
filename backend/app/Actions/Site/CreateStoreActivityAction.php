<?php

namespace App\Actions\Site;

use App\Models\Site\StoreActivity;
use Illuminate\Support\Facades\DB;

class CreateStoreActivityAction
{
    /**
     * @param  array<string, mixed>  $data
     */
    public function execute(array $data): StoreActivity
    {
        return DB::transaction(function () use ($data): StoreActivity {
            if (! array_key_exists('sort_order', $data) || $data['sort_order'] === null) {
                $maxOrder = StoreActivity::query()->max('sort_order');
                $data['sort_order'] = is_numeric($maxOrder) ? ((int) $maxOrder + 1) : 0;
            }

            return StoreActivity::query()->create($data);
        });
    }
}
