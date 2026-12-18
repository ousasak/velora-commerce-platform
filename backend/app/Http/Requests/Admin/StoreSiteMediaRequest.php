<?php

namespace App\Http\Requests\Admin;

use App\Enums\Auth\RoleSlug;
use App\Enums\Site\SiteMediaKind;
use App\Support\ApiResponse;
use App\Traits\ApiValidationErrors;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Validation\Rule;

class StoreSiteMediaRequest extends FormRequest
{
    use ApiValidationErrors;

    public function authorize(): bool
    {
        return $this->user()?->hasAnyRole(RoleSlug::siteManagementSlugs()) ?? false;
    }

    protected function failedAuthorization(): void
    {
        throw new HttpResponseException(
            ApiResponse::error('You do not have permission to upload site media.', 403)
        );
    }

    public function rules(): array
    {
        $kind = SiteMediaKind::tryFrom((string) $this->input('kind'));

        return [
            'kind' => ['required', 'string', Rule::in(SiteMediaKind::values())],
            'file' => $kind?->fileRules() ?? ['required', 'file'],
        ];
    }
}
