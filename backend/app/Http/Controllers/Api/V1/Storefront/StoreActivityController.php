<?php

namespace App\Http\Controllers\Api\V1\Storefront;

use App\Http\Controllers\Controller;
use App\Models\Site\StoreActivity;
use App\Support\ApiResponse;
use App\Support\SiteContentCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;

class StoreActivityController extends Controller
{
    private const PUBLIC_TTL_SECONDS = 60;

    public function index(): JsonResponse
    {
        $activities = Cache::remember(
            SiteContentCache::ACTIVITIES_KEY,
            now()->addSeconds(self::PUBLIC_TTL_SECONDS),
            fn () => StoreActivity::query()
                ->where('is_active', true)
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get()
                ->map(fn (StoreActivity $activity) => $activity->toPublicArray())
                ->all(),
        );

        return ApiResponse::success(['activities' => $activities], 'Store activities retrieved');
    }
}
