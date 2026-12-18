<?php

namespace App\Enums\Site;

enum StoreActivityType: string
{
    case Promotion = 'promotion';
    case Event = 'event';
    case Exhibition = 'exhibition';
    case Launch = 'launch';
    case Community = 'community';

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
