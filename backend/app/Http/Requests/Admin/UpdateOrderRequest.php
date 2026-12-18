<?php

namespace App\Http\Requests\Admin;

use App\Enums\Order\OrderStatus;
use App\Enums\Order\PaymentStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => [
                'sometimes',
                'required',
                'string',
                Rule::in(OrderStatus::adminEditableValues()),
            ],
            'payment_status' => [
                'sometimes',
                'required',
                'string',
                Rule::in(PaymentStatus::values()),
            ],
            'reason' => ['nullable', 'string', 'max:500'],
            'notes' => ['nullable', 'string'],
            'customer_phone' => ['nullable', 'string', 'max:30'],
        ];
    }
}
