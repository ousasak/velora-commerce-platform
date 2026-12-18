<?php

namespace Database\Seeders\Site;

use App\Models\Site\SiteBanner;
use App\Models\Site\SiteSetting;
use App\Support\SiteContentCache;
use App\Support\SiteSettingsDefaults;
use Illuminate\Database\Seeder;

class SiteSettingsSeeder extends Seeder
{
    public function run(): void
    {
        foreach (SiteSettingsDefaults::groups() as $group => $data) {
            SiteSetting::query()->firstOrCreate(
                ['group' => $group],
                ['data' => $data],
            );
        }

        if (! SiteBanner::query()->exists()) {
            SiteBanner::query()->create(SiteSettingsDefaults::defaultBanner());
        }

        $this->call(StoreActivitySeeder::class);

        SiteContentCache::clear();
    }
}
