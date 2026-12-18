<?php

namespace App\Observers;

use App\Support\SiteContentCache;

/**
 * Clears cached public store activities whenever an activity record changes.
 */
class StoreActivityObserver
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
