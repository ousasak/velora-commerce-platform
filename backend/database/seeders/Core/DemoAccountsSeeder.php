<?php

namespace Database\Seeders\Core;

use App\Enums\Auth\RoleSlug;
use App\Models\Auth\Role;
use App\Models\Auth\User;
use App\Models\Customer\Address;
use App\Models\Customer\Wishlist;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DemoAccountsSeeder extends Seeder
{
    public function run(): void
    {
        $this->call(RolePermissionSeeder::class);

        $superAdminRole = Role::query()->where('slug', RoleSlug::SuperAdmin->value)->firstOrFail();
        $adminRole = Role::query()->where('slug', RoleSlug::Admin->value)->firstOrFail();
        $staffRole = Role::query()->where('slug', RoleSlug::Staff->value)->firstOrFail();
        $customerRole = Role::query()->where('slug', RoleSlug::Customer->value)->firstOrFail();

        $staffAccounts = [
            [
                'email' => 'admin@velorastore.test',
                'name' => 'Velora Store Super Admin',
                'phone' => '+85512880001',
                'role_id' => $superAdminRole->id,
            ],
            [
                'email' => 'manager@velorastore.test',
                'name' => 'Velora Store Admin',
                'phone' => '+85512880002',
                'role_id' => $adminRole->id,
            ],
            [
                'email' => 'staff@velorastore.test',
                'name' => 'Velora Store Staff',
                'phone' => '+85512880004',
                'role_id' => $staffRole->id,
            ],
        ];

        foreach ($staffAccounts as $account) {
            $user = User::query()->updateOrCreate(
                ['email' => $account['email']],
                [
                    'name' => $account['name'],
                    'password' => Hash::make('password'),
                    'phone' => $account['phone'],
                    'is_active' => true,
                    'email_verified_at' => now(),
                ]
            );
            $user->roles()->syncWithoutDetaching([$account['role_id']]);
        }

        $customers = [
            [
                'email' => 'customer@velorastore.test',
                'name' => 'Demo Customer',
                'phone' => '+85512345600',
                'days_ago' => 75,
                'address' => [
                    'label' => 'Home',
                    'line1' => 'No. 28, Street 310, Boeung Keng Kang 1',
                    'city' => 'Phnom Penh',
                    'state' => 'Chamkarmon',
                    'postal_code' => '120102',
                ],
            ],
            [
                'email' => 'sophea.meas@velorastore.test',
                'name' => 'Sophea Meas',
                'phone' => '+85512345601',
                'days_ago' => 62,
                'address' => [
                    'label' => 'Home',
                    'line1' => 'No. 14, Street 63, Tonle Bassac',
                    'city' => 'Phnom Penh',
                    'state' => 'Chamkarmon',
                    'postal_code' => '120101',
                ],
            ],
            [
                'email' => 'dara.sok@velorastore.test',
                'name' => 'Dara Sok',
                'phone' => '+85512345602',
                'days_ago' => 48,
                'address' => [
                    'label' => 'Office',
                    'line1' => 'Building B, Street 271, Tuek Thla',
                    'city' => 'Phnom Penh',
                    'state' => 'Sen Sok',
                    'postal_code' => '120802',
                ],
            ],
            [
                'email' => 'chantha.lim@velorastore.test',
                'name' => 'Chantha Lim',
                'phone' => '+85512345603',
                'days_ago' => 36,
                'address' => [
                    'label' => 'Home',
                    'line1' => 'No. 45, Sivutha Blvd, Svay Dangkum',
                    'city' => 'Siem Reap',
                    'state' => 'Siem Reap',
                    'postal_code' => '171202',
                ],
            ],
            [
                'email' => 'borey.kem@velorastore.test',
                'name' => 'Borey Kem',
                'phone' => '+85512345604',
                'days_ago' => 24,
                'address' => [
                    'label' => 'Home',
                    'line1' => 'No. 102, Street 1, Svay Por',
                    'city' => 'Battambang',
                    'state' => 'Battambang',
                    'postal_code' => '021401',
                ],
            ],
            [
                'email' => 'rithy.vong@velorastore.test',
                'name' => 'Rithy Vong',
                'phone' => '+85512345605',
                'days_ago' => 11,
                'address' => [
                    'label' => 'Home',
                    'line1' => 'No. 19, Street 2004, Kakab',
                    'city' => 'Phnom Penh',
                    'state' => 'Por Sen Chey',
                    'postal_code' => '120906',
                ],
            ],
            [
                'email' => 'malis.chhay@velorastore.test',
                'name' => 'Malis Chhay',
                'phone' => '+85512345606',
                'days_ago' => 5,
                'address' => [
                    'label' => 'Home',
                    'line1' => 'No. 88, Riverside Blvd, Kampong Kandal',
                    'city' => 'Kampot',
                    'state' => 'Kampot',
                    'postal_code' => '070701',
                ],
            ],
            [
                'email' => 'nita.phan@velorastore.test',
                'name' => 'Nita Phan',
                'phone' => '+85512345607',
                'days_ago' => 2,
                'address' => [
                    'label' => 'Home',
                    'line1' => 'No. 52, Samdech Pan Ave, Boeung Raing',
                    'city' => 'Phnom Penh',
                    'state' => 'Daun Penh',
                    'postal_code' => '120211',
                ],
            ],
        ];

        foreach ($customers as $entry) {
            $createdAt = now()->subDays($entry['days_ago']);
            $user = User::query()->updateOrCreate(
                ['email' => $entry['email']],
                [
                    'name' => $entry['name'],
                    'password' => Hash::make('password'),
                    'phone' => $entry['phone'],
                    'is_active' => true,
                    'email_verified_at' => $createdAt,
                ]
            );

            if ($user->wasRecentlyCreated) {
                $user->forceFill(['created_at' => $createdAt, 'updated_at' => $createdAt])->saveQuietly();
            }

            $user->roles()->syncWithoutDetaching([$customerRole->id]);

            Address::query()->updateOrCreate(
                [
                    'user_id' => $user->id,
                    'label' => $entry['address']['label'],
                ],
                [
                    'full_name' => $entry['name'],
                    'phone' => $entry['phone'],
                    'line1' => $entry['address']['line1'],
                    'city' => $entry['address']['city'],
                    'state' => $entry['address']['state'],
                    'postal_code' => $entry['address']['postal_code'],
                    'country' => 'KH',
                    'is_default' => true,
                ]
            );

            Wishlist::query()->updateOrCreate([
                'user_id' => $user->id,
                'name' => 'Default',
            ]);
        }
    }
}
