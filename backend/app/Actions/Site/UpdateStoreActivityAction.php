<?php

namespace App\Actions\Site;

use App\Models\Site\StoreActivity;
use Illuminate\Support\Facades\DB;

class UpdateStoreActivityAction
{
    /**
     * @param  array<string, mixed>  $data
     */
    public function execute(StoreActivity $activity, array $data): StoreActivity
    {
        return DB::transaction(function () use ($activity, $data): StoreActivity {
            $activity->fill($data);
            $activity->save();

            return $activity->refresh();
        });
    }
}
