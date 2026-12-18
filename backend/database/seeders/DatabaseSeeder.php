<?php

namespace Database\Seeders;

use App\Models\Site\Setting;
use Database\Seeders\Catalog\BlogSeeder;
use Database\Seeders\Catalog\PerfumeCatalogSeeder;
use Database\Seeders\Catalog\PerfumeReviewsSeeder;
use Database\Seeders\Core\DemoAccountsSeeder;
use Database\Seeders\Sales\CouponSeeder;
use Database\Seeders\Sales\PerfumeOrdersSeeder;
use Database\Seeders\Site\SiteSettingsSeeder;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            DemoAccountsSeeder::class,
            PerfumeCatalogSeeder::class,
            CouponSeeder::class,
            PerfumeOrdersSeeder::class,
            PerfumeReviewsSeeder::class,
            BlogSeeder::class,
            SiteSettingsSeeder::class,
        ]);

        Setting::query()->updateOrCreate(
            ['key' => 'store_name'],
            [
                'group' => 'general',
                'value' => 'Velora Store',
                'type' => 'string',
            ]
        );

        Setting::query()->updateOrCreate(
            ['key' => 'currency'],
            [
                'group' => 'general',
                'value' => 'USD',
                'type' => 'string',
            ]
        );
    }
}
