<?php

namespace Database\Seeders\Core;

use App\Enums\Auth\RoleSlug;
use App\Models\Auth\Permission;
use App\Models\Auth\Role;
use Illuminate\Database\Seeder;

class RolePermissionSeeder extends Seeder
{
    public function run(): void
    {
        $permissions = [
            ['name' => 'View Products', 'slug' => 'products.view', 'group' => 'products'],
            ['name' => 'Create Products', 'slug' => 'products.create', 'group' => 'products'],
            ['name' => 'Update Products', 'slug' => 'products.update', 'group' => 'products'],
            ['name' => 'Delete Products', 'slug' => 'products.delete', 'group' => 'products'],
            ['name' => 'View Categories', 'slug' => 'categories.view', 'group' => 'categories'],
            ['name' => 'Create Categories', 'slug' => 'categories.create', 'group' => 'categories'],
            ['name' => 'Update Categories', 'slug' => 'categories.update', 'group' => 'categories'],
            ['name' => 'Delete Categories', 'slug' => 'categories.delete', 'group' => 'categories'],
            ['name' => 'View Reviews', 'slug' => 'reviews.view', 'group' => 'reviews'],
            ['name' => 'Moderate Reviews', 'slug' => 'reviews.moderate', 'group' => 'reviews'],
            ['name' => 'View Coupons', 'slug' => 'coupons.view', 'group' => 'coupons'],
            ['name' => 'Create Coupons', 'slug' => 'coupons.create', 'group' => 'coupons'],
            ['name' => 'Update Coupons', 'slug' => 'coupons.update', 'group' => 'coupons'],
            ['name' => 'Delete Coupons', 'slug' => 'coupons.delete', 'group' => 'coupons'],
            ['name' => 'View Inventory', 'slug' => 'inventory.view', 'group' => 'inventory'],
            ['name' => 'Adjust Inventory', 'slug' => 'inventory.adjust', 'group' => 'inventory'],
            ['name' => 'View Orders', 'slug' => 'orders.view', 'group' => 'orders'],
            ['name' => 'Update Orders', 'slug' => 'orders.update', 'group' => 'orders'],
            ['name' => 'Update Order Status', 'slug' => 'orders.update_status', 'group' => 'orders'],
            ['name' => 'Cancel Orders', 'slug' => 'orders.cancel', 'group' => 'orders'],
            ['name' => 'View Payments', 'slug' => 'payments.view', 'group' => 'payments'],
            ['name' => 'Verify Payments', 'slug' => 'payments.verify', 'group' => 'payments'],
            ['name' => 'Collect COD Payments', 'slug' => 'payments.collect_cod', 'group' => 'payments'],
            ['name' => 'View Customers', 'slug' => 'customers.view', 'group' => 'customers'],
            ['name' => 'Update Customers', 'slug' => 'customers.update', 'group' => 'customers'],
            ['name' => 'View Reports', 'slug' => 'reports.view', 'group' => 'reports'],
            ['name' => 'Manage Settings', 'slug' => 'settings.manage', 'group' => 'settings'],
            ['name' => 'View Users', 'slug' => 'users.view', 'group' => 'users'],
            ['name' => 'Create Users', 'slug' => 'users.create', 'group' => 'users'],
            ['name' => 'Update Users', 'slug' => 'users.update', 'group' => 'users'],
            ['name' => 'Delete Users', 'slug' => 'users.delete', 'group' => 'users'],
        ];

        foreach ($permissions as $permission) {
            Permission::query()->updateOrCreate(
                ['slug' => $permission['slug']],
                $permission
            );
        }

        $roles = [
            RoleSlug::SuperAdmin->value => [
                'name' => 'Super Admin',
                'description' => 'Full access to all Velora Store admin features',
                'permissions' => Permission::query()->pluck('id')->all(),
            ],
            RoleSlug::Admin->value => [
                'name' => 'Admin',
                'description' => 'Manage catalog, orders, and customers',
                'permissions' => Permission::query()
                    ->whereIn('slug', [
                        'products.view',
                        'products.create',
                        'products.update',
                        'products.delete',
                        'categories.view',
                        'categories.create',
                        'categories.update',
                        'categories.delete',
                        'reviews.view',
                        'reviews.moderate',
                        'coupons.view',
                        'coupons.create',
                        'coupons.update',
                        'coupons.delete',
                        'inventory.view',
                        'inventory.adjust',
                        'orders.view',
                        'orders.update',
                        'orders.update_status',
                        'orders.cancel',
                        'payments.view',
                        'payments.verify',
                        'payments.collect_cod',
                        'customers.view',
                        'customers.update',
                        'reports.view',
                    ])
                    ->pluck('id')
                    ->all(),
            ],
            RoleSlug::Staff->value => [
                'name' => 'Staff',
                'description' => 'Limited operational access',
                'permissions' => Permission::query()
                    ->whereIn('slug', [
                        'products.view',
                        'categories.view',
                        'reviews.view',
                        'coupons.view',
                        'inventory.view',
                        'orders.view',
                        'orders.update',
                        'orders.update_status',
                        'payments.view',
                        'customers.view',
                    ])
                    ->pluck('id')
                    ->all(),
            ],
            RoleSlug::Customer->value => [
                'name' => 'Customer',
                'description' => 'Storefront shopper with account access',
                'permissions' => [],
            ],
        ];

        foreach ($roles as $slug => $roleData) {
            $role = Role::query()->updateOrCreate(
                ['slug' => $slug],
                [
                    'name' => $roleData['name'],
                    'description' => $roleData['description'],
                ]
            );

            $role->permissions()->sync($roleData['permissions']);
        }
    }
}
