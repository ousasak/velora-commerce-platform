<?php

namespace App\Actions\Site;

use App\Models\Site\StoreActivity;
use App\Services\CloudinaryService;
use App\Support\PublicDiskMedia;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class DeleteStoreActivityAction
{
    public function __construct(private readonly CloudinaryService $cloudinary) {}

    public function execute(StoreActivity $activity): void
    {
        $publicId = $activity->cloudinary_public_id;

        if (is_string($publicId) && $publicId !== '') {
            try {
                $this->cloudinary->destroy($publicId);
            } catch (RuntimeException|ConnectionException) {
                abort(502, 'Unable to remove the activity image from media storage.');
            }
        } else {
            PublicDiskMedia::deleteIfLocal($activity->image_url);
        }

        DB::transaction(function () use ($activity): void {
            $activity->delete();
        });
    }
}
