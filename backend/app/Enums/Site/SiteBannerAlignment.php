<?php

namespace App\Enums\Site;

enum SiteBannerAlignment: string
{
    case Left = 'left';
    case Center = 'center';
    case Right = 'right';

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
