<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateCouponRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('code') && is_string($this->input('code'))) {
            $this->merge(['code' => strtoupper(trim($this->input('code')))]);
        }
    }

    public function rules(): array
    {
        $couponId = $this->route('coupon')?->id;

        return [
            'code' => [
                'sometimes',
                'required',
                'string',
                'min:2',
                'max:40',
                'regex:/^[A-Z0-9_-]+$/',
                Rule::unique('coupons', 'code')->ignore($couponId),
            ],
            'name' => ['sometimes', 'required', 'string', 'min:2', 'max:120'],
            'type' => ['sometimes', 'required', 'string', Rule::in(['percent', 'fixed'])],
            'value' => ['sometimes', 'required', 'numeric', 'gt:0'],
            'min_order_amount' => ['nullable', 'numeric', 'min:0'],
            'max_discount_amount' => ['nullable', 'numeric', 'gt:0'],
            'usage_limit' => ['nullable', 'integer', 'min:1'],
            'per_user_limit' => ['nullable', 'integer', 'min:1'],
            'is_active' => ['sometimes', 'boolean'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $coupon = $this->route('coupon');
            $type = $this->input('type', $coupon?->type);
            $value = $this->has('value') ? (float) $this->input('value') : (float) ($coupon?->value ?? 0);

            if ($type === 'percent' && $value > 100) {
                $validator->errors()->add('value', 'Percentage discount cannot exceed 100%.');
            }

            $startsAt = $this->has('starts_at') ? $this->input('starts_at') : $coupon?->starts_at?->toISOString();
            $endsAt = $this->has('ends_at') ? $this->input('ends_at') : $coupon?->ends_at?->toISOString();

            if ($startsAt && $endsAt && strtotime((string) $endsAt) <= strtotime((string) $startsAt)) {
                $validator->errors()->add('ends_at', 'Expiry date must be later than start date.');
            }
        });
    }
}
