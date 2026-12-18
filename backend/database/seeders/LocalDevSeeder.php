<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class LocalDevSeeder extends Seeder
{
    /**
     * Seed local development perfume store data without requiring Cloudinary credentials.
     */
    public function run(): void
    {
        $this->call(DatabaseSeeder::class);
    }
}
