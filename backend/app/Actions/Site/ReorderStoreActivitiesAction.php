<?php

namespace App\Actions\Site;

use App\Models\Site\StoreActivity;
use App\Support\SiteContentCache;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

class ReorderStoreActivitiesAction
{
    /**
     * @param  list<int>  $ids
     * @return Collection<int, StoreActivity>
     */
    public function execute(array $ids): Collection
    {
        DB::transaction(function () use ($ids): void {
            foreach ($ids as $sortOrder => $id) {
                StoreActivity::query()->whereKey($id)->update(['sort_order' => $sortOrder]);
            }
        });

        SiteContentCache::clear();

        return StoreActivity::query()
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();
    }
}
