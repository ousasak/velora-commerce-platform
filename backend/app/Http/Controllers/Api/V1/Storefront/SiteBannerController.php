<?php

namespace App\Http\Controllers\Api\V1\Storefront;

use App\Http\Controllers\Controller;
use App\Models\Site\SiteBanner;
use App\Support\ApiResponse;
use App\Support\SiteContentCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;

class SiteBannerController extends Controller
{
    private const PUBLIC_TTL_SECONDS = 60;

    public function index(): JsonResponse
    {
        $banners = Cache::remember(
            SiteContentCache::BANNERS_KEY,
            now()->addSeconds(self::PUBLIC_TTL_SECONDS),
            fn () => SiteBanner::query()
                ->where('is_active', true)
                ->where(fn ($query) => $query->whereNull('starts_at')->orWhere('starts_at', '<=', now()))
                ->where(fn ($query) => $query->whereNull('ends_at')->orWhere('ends_at', '>=', now()))
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get()
                ->map(fn (SiteBanner $banner) => $banner->toPublicArray())
                ->all(),
        );

        return ApiResponse::success(['banners' => $banners], 'Banners retrieved');
    }
}
