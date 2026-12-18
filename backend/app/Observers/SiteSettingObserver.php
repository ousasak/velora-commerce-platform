<?php

namespace App\Observers;

use App\Support\SiteContentCache;

/**
 * Clears cached public site settings whenever a setting record changes.
 */
class SiteSettingObserver
{
    public function saved(): void
    {
        SiteContentCache::clear();
    }

    public function deleted(): void
    {
        SiteContentCache::clear();
    }
}
