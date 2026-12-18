<?php

namespace App\Http\Requests\Storefront;

use App\Enums\Order\PaymentMethod;
use App\Services\Order\ShippingCalculator;
use App\Support\CambodiaProvinces;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreCheckoutRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $isGuest = auth('api')->user() === null;
        $provinceCodes = CambodiaProvinces::codes();
        $shippingMethods = ShippingCalculator::supportedMethods();

        return [
            'idempotency_key' => ['nullable', 'string', 'max:100'],
            'customer' => [$isGuest ? 'required' : 'nullable', 'array'],
            'customer.name' => [$isGuest ? 'required' : 'nullable', 'string', 'max:120'],
            'customer.email' => [$isGuest ? 'required' : 'nullable', 'email', 'max:255'],
            'customer.phone' => [$isGuest ? 'required' : 'nullable', 'string', 'max:30'],
            'shipping_address' => ['required', 'array'],
            'shipping_address.province_code' => ['required', 'string', Rule::in($provinceCodes)],
            'shipping_address.province_name' => ['nullable', 'string', 'max:120'],
            'shipping_address.district' => ['required', 'string', 'max:120'],
            'shipping_address.commune' => ['nullable', 'string', 'max:120'],
            'shipping_address.village' => ['nullable', 'string', 'max:120'],
            'shipping_address.address_line' => ['required', 'string', 'max:255'],
            'shipping_address.delivery_note' => ['nullable', 'string', 'max:500'],
            'shipping_method' => ['nullable', 'string', Rule::in($shippingMethods)],
            'payment_method' => ['nullable', 'string', Rule::in(PaymentMethod::values())],
            'coupon_code' => ['nullable', 'string', 'max:64'],
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.product_id' => ['required', 'integer', 'min:1'],
            'items.*.variant_id' => ['nullable', 'integer', 'min:1'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:999'],
        ];
    }
}
