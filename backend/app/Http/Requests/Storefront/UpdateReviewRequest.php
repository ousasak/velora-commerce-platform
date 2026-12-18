<?php

namespace App\Http\Requests\Storefront;

use App\Rules\SafePublicMediaUrl;
use Illuminate\Foundation\Http\FormRequest;

class UpdateReviewRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'rating' => ['sometimes', 'required', 'integer', 'min:1', 'max:5'],
            'title' => ['sometimes', 'required', 'string', 'min:2', 'max:150'],
            'body' => ['sometimes', 'required', 'string', 'min:5', 'max:2000'],
            'skin_type' => ['nullable', 'string', 'max:60'],
            'shade' => ['nullable', 'string', 'max:100'],
            'photos' => ['nullable', 'array', 'max:3'],
            'photos.*' => ['required', 'string', 'max:500', new SafePublicMediaUrl],
        ];
    }
}
