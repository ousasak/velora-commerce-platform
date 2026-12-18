<?php

namespace App\Traits;

use App\Support\ApiResponse;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Http\Exceptions\HttpResponseException;

/**
 * Formats FormRequest validation errors into the standard API JSON envelope.
 */
trait ApiValidationErrors
{
    protected function failedValidation(Validator $validator): void
    {
        throw new HttpResponseException(
            ApiResponse::error(
                $validator->errors()->first() ?: 'The given data was invalid.',
                422,
                $validator->errors()->toArray()
            )
        );
    }
}
