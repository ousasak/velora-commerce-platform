<?php

namespace App\Support;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Handles storing and cleaning up media files on Laravel's public storage disk.
 */
class PublicDiskMedia
{
    /**
     * Store an uploaded file under storage/app/public/images/{directory} and return its public /storage/ URL.
     *
     * @return array{url: string, storage_path: string}
     */
    public static function storeUploadedFile(UploadedFile $file, string $directory, string $namePrefix): array
    {
        $cleanDir = trim($directory, '/');
        $ext = strtolower($file->guessExtension() ?: $file->getClientOriginalExtension() ?: 'jpg');
        if (! preg_match('/^[a-z0-9]{1,8}$/', $ext)) {
            $ext = 'jpg';
        }

        $filename = Str::slug($namePrefix ?: 'media').'-'.Str::uuid().'.'.$ext;
        $relativeDiskPath = "images/{$cleanDir}/{$filename}";

        Storage::disk('public')->putFileAs("images/{$cleanDir}", $file, $filename);

        return [
            'url' => '/storage/'.$relativeDiskPath,
            'storage_path' => $relativeDiskPath,
        ];
    }

    /**
     * Safely remove a file on the public disk if the URL points to /storage/...
     */
    public static function deleteIfLocal(?string $urlOrPath): void
    {
        if (! is_string($urlOrPath)) {
            return;
        }

        $path = trim($urlOrPath);
        if (! str_starts_with($path, '/storage/')) {
            return;
        }

        $relative = ltrim(substr($path, strlen('/storage/')), '/');
        if ($relative === '' || str_contains($relative, '..') || str_contains($relative, '\\')) {
            return;
        }

        if (Storage::disk('public')->exists($relative)) {
            Storage::disk('public')->delete($relative);
        }
    }
}
