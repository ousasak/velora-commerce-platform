<?php

namespace App\Observers;

use App\Support\SiteContentCache;

/**
 * Clears cached public banners whenever a banner record changes.
 */
class SiteBannerObserver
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
