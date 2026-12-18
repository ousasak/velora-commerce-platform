<?php

namespace App\Http\Requests\Admin;

use App\Enums\Auth\RoleSlug;
use App\Rules\SafePublicMediaUrl;
use App\Support\ApiResponse;
use App\Traits\ApiValidationErrors;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;

abstract class UpdateSiteSettingsRequest extends FormRequest
{
    use ApiValidationErrors;

    public function authorize(): bool
    {
        return $this->user()?->hasAnyRole(RoleSlug::siteManagementSlugs()) ?? false;
    }

    protected function failedAuthorization(): void
    {
        throw new HttpResponseException(
            ApiResponse::error('You do not have permission to manage site settings.', 403)
        );
    }

    protected function prepareForValidation(): void
    {
        $data = $this->input('data');
        if (is_array($data)) {
            $this->merge(['data' => $this->stripTagsRecursively($data)]);
        }
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'data' => ['required', 'array'],
            ...$this->groupRules(),
        ];
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    abstract protected function groupRules(): array;

    /**
     * @return array<int, mixed>
     */
    protected function httpsOrRelativeUrl(bool $required = false, bool $allowRelative = true): array
    {
        return [
            $required ? 'required' : 'sometimes',
            'nullable',
            'string',
            'max:2048',
            new SafePublicMediaUrl($allowRelative),
        ];
    }

    private function stripTagsRecursively(array $values): array
    {
        foreach ($values as $key => $value) {
            if (is_array($value)) {
                $values[$key] = $this->stripTagsRecursively($value);
            } elseif (is_string($value)) {
                $values[$key] = strip_tags($value);
            }
        }

        return $values;
    }
}
