<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ReorderSiteBannersRequest;
use App\Http\Requests\Admin\StoreSiteBannerRequest;
use App\Http\Requests\Admin\UpdateSiteBannerRequest;
use App\Models\Site\SiteBanner;
use App\Services\Site\AdminSiteAuditService;
use App\Support\ApiResponse;
use App\Support\SiteBannerMedia;
use App\Support\SiteContentCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SiteBannerController extends Controller
{
    public function __construct(private readonly AdminSiteAuditService $audit) {}

    public function index(): JsonResponse
    {
        return ApiResponse::success([
            'banners' => SiteBanner::query()->orderBy('sort_order')->orderBy('id')->get(),
        ], 'Banners retrieved');
    }

    public function store(StoreSiteBannerRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['media_type'] = SiteBannerMedia::typeFromUrl($data['media_url']);
        $data['headline_km'] = $data['headline_km'] ?? '';
        $data['headline_en'] = $data['headline_en'] ?? '';
        $banner = SiteBanner::query()->create($data);
        $this->audit->record($request, 'site_banner.created', 'site_banner', $banner->id);

        return ApiResponse::success(['banner' => $banner], 'Banner created', 201);
    }

    public function update(UpdateSiteBannerRequest $request, SiteBanner $banner): JsonResponse
    {
        $data = $request->validated();
        $mediaUrl = $data['media_url'] ?? $banner->media_url;
        $data['media_type'] = SiteBannerMedia::typeFromUrl($mediaUrl) ?? $banner->media_type;
        $data['headline_km'] = array_key_exists('headline_km', $data)
            ? ($data['headline_km'] ?? '')
            : $banner->headline_km;
        $data['headline_en'] = array_key_exists('headline_en', $data)
            ? ($data['headline_en'] ?? '')
            : $banner->headline_en;
        $banner->fill($data);
        $banner->save();
        $this->audit->record($request, 'site_banner.updated', 'site_banner', $banner->id);

        return ApiResponse::success(['banner' => $banner], 'Banner updated');
    }

    public function destroy(Request $request, SiteBanner $banner): JsonResponse
    {
        $bannerId = $banner->id;
        $banner->delete();
        $this->audit->record($request, 'site_banner.deleted', 'site_banner', $bannerId);

        return ApiResponse::success(null, 'Banner deleted');
    }

    public function reorder(ReorderSiteBannersRequest $request): JsonResponse
    {
        $ids = $request->validated('ids');

        DB::transaction(function () use ($ids): void {
            foreach ($ids as $sortOrder => $id) {
                SiteBanner::query()->whereKey($id)->update(['sort_order' => $sortOrder]);
            }
        });

        $this->audit->record($request, 'site_banner.reordered', 'site_banner');
        SiteContentCache::clear();

        return ApiResponse::success([
            'banners' => SiteBanner::query()->orderBy('sort_order')->orderBy('id')->get(),
        ], 'Banners reordered');
    }
}
