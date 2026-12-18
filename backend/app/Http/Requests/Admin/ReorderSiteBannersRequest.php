<?php

namespace App\Http\Requests\Admin;

use App\Enums\Auth\RoleSlug;
use App\Support\ApiResponse;
use App\Traits\ApiValidationErrors;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;

class ReorderSiteBannersRequest extends FormRequest
{
    use ApiValidationErrors;

    public function authorize(): bool
    {
        return $this->user()?->hasAnyRole(RoleSlug::siteManagementSlugs()) ?? false;
    }

    protected function failedAuthorization(): void
    {
        throw new HttpResponseException(
            ApiResponse::error('You do not have permission to manage site banners.', 403)
        );
    }

    public function rules(): array
    {
        return [
            'ids' => ['required', 'array', 'min:1', 'max:100'],
            'ids.*' => ['required', 'integer', 'distinct', 'exists:site_banners,id'],
        ];
    }
}
