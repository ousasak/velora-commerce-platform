<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateBrandingSettingsRequest;
use App\Http\Requests\Admin\UpdateContactSettingsRequest;
use App\Http\Requests\Admin\UpdateFooterSettingsRequest;
use App\Http\Requests\Admin\UpdateSeoSettingsRequest;
use App\Models\Site\SiteSetting;
use App\Services\Site\AdminSiteAuditService;
use App\Support\ApiResponse;
use App\Support\SiteSettingsDefaults;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\JsonResponse;

class SiteSettingsController extends Controller
{
    public function __construct(private readonly AdminSiteAuditService $audit) {}

    public function showGroup(string $group): JsonResponse
    {
        $defaults = SiteSettingsDefaults::groups()[$group] ?? null;
        if ($defaults === null) {
            return ApiResponse::error('Unknown site settings group.', 404);
        }

        $data = array_replace(
            $defaults,
            SiteSetting::query()->where('group', $group)->first()?->data ?? [],
        );

        return ApiResponse::success(['group' => $group, 'data' => $data], 'Site settings retrieved');
    }

    public function updateBranding(UpdateBrandingSettingsRequest $request): JsonResponse
    {
        return $this->saveGroup($request, 'branding');
    }

    public function updateContact(UpdateContactSettingsRequest $request): JsonResponse
    {
        return $this->saveGroup($request, 'contact');
    }

    public function updateFooter(UpdateFooterSettingsRequest $request): JsonResponse
    {
        return $this->saveGroup($request, 'footer');
    }

    public function updateSeo(UpdateSeoSettingsRequest $request): JsonResponse
    {
        return $this->saveGroup($request, 'seo');
    }

    private function saveGroup(FormRequest $request, string $group): JsonResponse
    {
        $defaults = SiteSettingsDefaults::groups()[$group];
        $record = SiteSetting::query()->firstOrNew(['group' => $group]);
        $updated = array_intersect_key($request->validated('data'), $defaults);
        $record->data = array_replace($defaults, $record->data ?? [], $updated);
        $record->updated_by = $request->user()->id;
        $record->save();

        $this->audit->record(
            $request,
            'site_settings.updated',
            'site_setting',
            $record->id,
            ['group' => $group],
        );

        return ApiResponse::success(
            ['group' => $group, 'data' => $record->data],
            'Site settings updated',
        );
    }
}
