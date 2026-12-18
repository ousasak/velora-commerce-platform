<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Enums\Site\SiteMediaKind;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreSiteMediaRequest;
use App\Services\CloudinaryService;
use App\Services\Site\AdminSiteAuditService;
use App\Support\ApiResponse;
use App\Support\PublicDiskMedia;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use RuntimeException;

class SiteMediaController extends Controller
{
    public function __construct(
        private readonly CloudinaryService $cloudinary,
        private readonly AdminSiteAuditService $audit,
    ) {}

    public function store(StoreSiteMediaRequest $request): JsonResponse
    {
        $file = $request->file('file');
        if (! $file instanceof UploadedFile) {
            return ApiResponse::error('Unable to read the uploaded media file.', 422);
        }

        $kind = $request->validated('kind');

        if (! $this->cloudinary->isConfigured()) {
            $stored = PublicDiskMedia::storeUploadedFile($file, 'site-settings', Str::lower($kind));
            $this->audit->record($request, 'site_media.uploaded', 'site_media', null, ['kind' => $kind, 'disk' => 'public']);

            return ApiResponse::success([
                'url' => $stored['url'],
                'public_id' => '',
                'kind' => $kind,
            ], 'Site media uploaded to local storage', 201);
        }

        $path = $file->getRealPath();
        if (! is_string($path) || $path === '') {
            return ApiResponse::error('Unable to read the uploaded media file.', 422);
        }

        $resourceType = SiteMediaKind::from($kind)->resourceType();

        try {
            $asset = $this->cloudinary->uploadLocalFile(
                absolutePath: $path,
                publicId: Str::lower($kind).'-'.Str::uuid(),
                folder: 'velora-store/site-settings',
                overwrite: false,
                resourceType: $resourceType,
            );
        } catch (RuntimeException) {
            return ApiResponse::error('The site media upload failed. Check the media service configuration.', 502);
        } catch (ConnectionException) {
            return ApiResponse::error('The site media upload failed.', 502);
        }

        $this->audit->record($request, 'site_media.uploaded', 'site_media', null, ['kind' => $kind]);

        return ApiResponse::success([
            'url' => $asset['secure_url'],
            'public_id' => $asset['public_id'],
            'kind' => $kind,
        ], 'Site media uploaded', 201);
    }
}
