<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Services\CloudinaryService;
use App\Support\ApiResponse;
use App\Support\PublicDiskMedia;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MediaController extends Controller
{
    public function __construct(private readonly CloudinaryService $cloudinary) {}

    public function cloudinarySignature(): JsonResponse
    {
        if (! $this->cloudinary->isConfigured()) {
            return ApiResponse::success([
                'mode' => 'local',
                'upload_url' => '/admin/media/local-upload',
            ], 'Local storage upload enabled');
        }

        try {
            return ApiResponse::success([
                'mode' => 'cloudinary',
                ...$this->cloudinary->signedUploadParams(),
            ], 'Cloudinary upload signature created');
        } catch (\Throwable $exception) {
            return ApiResponse::error($exception->getMessage(), 500);
        }
    }

    public function localUpload(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'file' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp,avif', 'max:5120'],
        ]);

        $file = $validated['file'];
        $stored = PublicDiskMedia::storeUploadedFile($file, 'products', 'product');

        return ApiResponse::success([
            'secure_url' => $stored['url'],
            'public_id' => '',
        ], 'Product image uploaded to local storage', 201);
    }
}
