<?php

namespace App\Enums\Auth;

enum RoleSlug: string
{
    case SuperAdmin = 'super-admin';
    case Admin = 'admin';
    case Staff = 'staff';
    case Customer = 'customer';

    /**
     * @return list<string>
     */
    public static function staffSlugs(): array
    {
        return [
            self::SuperAdmin->value,
            self::Admin->value,
            self::Staff->value,
        ];
    }

    /**
     * @return list<string>
     */
    public static function siteManagementSlugs(): array
    {
        return [
            self::Admin->value,
            self::SuperAdmin->value,
        ];
    }
}
