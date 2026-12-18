<?php

namespace App\Services\Site;

use App\Models\Admin\AdminActivityLog;
use Illuminate\Http\Request;

/**
 * Records audit trail entries for admin site-settings, banner, and media actions.
 */
class AdminSiteAuditService
{
    /**
     * @param  array<string, mixed>  $properties
     */
    public function record(
        Request $request,
        string $action,
        string $subjectType,
        ?int $subjectId = null,
        array $properties = [],
    ): void {
        AdminActivityLog::query()->create([
            'user_id' => $request->user()->id,
            'action' => $action,
            'subject_type' => $subjectType,
            'subject_id' => $subjectId,
            'properties' => $properties,
            'ip_address' => $request->ip(),
        ]);
    }
}
