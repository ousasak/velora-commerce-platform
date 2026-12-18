<?php

namespace App\Http\Requests\Admin;

use App\Enums\Auth\RoleSlug;
use App\Enums\Site\StoreActivityType;
use App\Rules\SafePublicMediaUrl;
use App\Support\ApiResponse;
use App\Support\SiteBannerMedia;
use App\Traits\ApiValidationErrors;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Validation\Rule;

abstract class StoreActivityRequest extends FormRequest
{
    use ApiValidationErrors;

    public function authorize(): bool
    {
        return $this->user()?->hasAnyRole(RoleSlug::siteManagementSlugs()) ?? false;
    }

    protected function failedAuthorization(): void
    {
        throw new HttpResponseException(
            ApiResponse::error('You do not have permission to manage store activities.', 403)
        );
    }

    protected function prepareForValidation(): void
    {
        $input = $this->stripTagsRecursively($this->all());

        foreach ([
            'description_en',
            'description_km',
            'cloudinary_public_id',
            'location',
            'activity_date',
            'link_url',
        ] as $field) {
            if (isset($input[$field]) && is_string($input[$field]) && trim($input[$field]) === '') {
                $input[$field] = null;
            }
        }

        $this->replace($input);
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    protected function activityRules(bool $isUpdate = false): array
    {
        $requiredOrSometimes = $isUpdate ? 'sometimes' : 'required';

        return [
            'title_en' => [$requiredOrSometimes, 'string', 'max:180'],
            'title_km' => [$requiredOrSometimes, 'string', 'max:180'],
            'description_en' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'description_km' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'image_url' => [$requiredOrSometimes, 'string', 'max:2048', $this->imageUrlRule()],
            'cloudinary_public_id' => ['sometimes', 'nullable', 'string', 'max:255'],
            'activity_type' => ['sometimes', 'string', Rule::in(StoreActivityType::values())],
            'location' => ['sometimes', 'nullable', 'string', 'max:180'],
            'activity_date' => ['sometimes', 'nullable', 'date'],
            'link_url' => ['sometimes', 'nullable', 'string', 'max:2048', new SafePublicMediaUrl],
            'is_active' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ];
    }

    private function imageUrlRule(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail): void {
            if (! is_string($value) || ! SiteBannerMedia::isAllowedMediaUrl($value, ['jpg', 'jpeg', 'png', 'webp'], allowRelative: true)) {
                $fail('The '.$attribute.' must use an allowed image URL and file extension.');
            }
        };
    }

    /**
     * @param  array<string|int, mixed>  $values
     * @return array<string|int, mixed>
     */
    private function stripTagsRecursively(array $values): array
    {
        foreach ($values as $key => $value) {
            if (is_array($value)) {
                $values[$key] = $this->stripTagsRecursively($value);
            } elseif (is_string($value)) {
                $values[$key] = trim(strip_tags($value));
            }
        }

        return $values;
    }
}
