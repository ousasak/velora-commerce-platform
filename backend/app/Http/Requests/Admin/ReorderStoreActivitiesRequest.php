<?php

namespace App\Http\Requests\Admin;

use App\Enums\Auth\RoleSlug;
use App\Support\ApiResponse;
use App\Traits\ApiValidationErrors;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;

class ReorderStoreActivitiesRequest extends FormRequest
{
    use ApiValidationErrors;

    public function authorize(): bool
    {
        return $this->user()?->hasAnyRole(RoleSlug::siteManagementSlugs()) ?? false;
    }

    protected function failedAuthorization(): void
    {
        throw new HttpResponseException(
            ApiResponse::error('You do not have permission to reorder store activities.', 403)
        );
    }

    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['required', 'integer', 'distinct', 'exists:store_activities,id'],
        ];
    }
}
