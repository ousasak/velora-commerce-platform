<?php

namespace App\Http\Controllers\Api\V1\Storefront;

use App\Http\Controllers\Controller;
use App\Models\Site\SiteSetting;
use App\Support\ApiResponse;
use App\Support\SiteContentCache;
use App\Support\SiteSettingsDefaults;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;

class SiteSettingsController extends Controller
{
    private const PUBLIC_TTL_SECONDS = 60;

    public function index(): JsonResponse
    {
        $groups = Cache::remember(
            SiteContentCache::SETTINGS_KEY,
            now()->addSeconds(self::PUBLIC_TTL_SECONDS),
            function (): array {
                $stored = SiteSetting::query()->get()->keyBy('group');
                $groups = [];

                foreach (SiteSettingsDefaults::groups() as $group => $defaults) {
                    $groups[$group] = array_replace($defaults, $stored->get($group)?->data ?? []);
                }

                return $groups;
            },
        );

        return ApiResponse::success($groups, 'Site settings retrieved');
    }
}
