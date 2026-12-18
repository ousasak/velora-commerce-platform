<?php

namespace App\Services\Order;

use App\Models\Site\Setting;
use App\Support\CambodiaProvinces;
use App\Support\StoreSettings;
use Illuminate\Validation\ValidationException;

/**
 * Calculates Cambodia destination-based shipping fees using configured store settings.
 */
class ShippingCalculator
{
    /**
     * @return list<string>
     */
    public static function supportedMethods(): array
    {
        return ['standard', 'express'];
    }

    /**
     * @return array{
     *   phnom_penh_rate: float,
     *   province_rate: float,
     *   express_surcharge: float,
     *   free_shipping_threshold: float,
     *   tax_rate: float,
     *   guest_checkout: bool
     * }
     */
    public function config(): array
    {
        $definitions = StoreSettings::definitions();
        $keys = [
            'shipping_phnom_penh_rate',
            'shipping_province_rate',
            'shipping_express_surcharge',
            'free_shipping_threshold',
            'tax_rate',
            'guest_checkout',
        ];

        $stored = Setting::query()
            ->whereIn('key', $keys)
            ->pluck('value', 'key')
            ->all();

        $resolve = function (string $key) use ($definitions, $stored): mixed {
            $definition = $definitions[$key];
            if (! array_key_exists($key, $stored)) {
                return $definition['default'];
            }

            return StoreSettings::castValue($definition['type'], $stored[$key]);
        };

        return [
            'phnom_penh_rate' => round(max(0.0, (float) $resolve('shipping_phnom_penh_rate')), 2),
            'province_rate' => round(max(0.0, (float) $resolve('shipping_province_rate')), 2),
            'express_surcharge' => round(max(0.0, (float) $resolve('shipping_express_surcharge')), 2),
            'free_shipping_threshold' => round(max(0.0, (float) $resolve('free_shipping_threshold')), 2),
            'tax_rate' => round(max(0.0, (float) $resolve('tax_rate')), 2),
            'guest_checkout' => (bool) $resolve('guest_checkout'),
        ];
    }

    /**
     * @return array{
     *   province_code: string,
     *   province_name: string,
     *   province_name_km: string,
     *   method: string,
     *   fee_usd: float,
     *   free_shipping: bool,
     *   free_shipping_threshold: float
     * }
     */
    public function calculate(string $provinceCode, string $method, float $discountedSubtotal): array
    {
        $province = CambodiaProvinces::find($provinceCode);
        if ($province === null) {
            throw ValidationException::withMessages([
                'shipping_address.province_code' => ['Selected province is not supported for delivery.'],
            ]);
        }

        $normalizedMethod = strtolower(trim($method));
        if (! in_array($normalizedMethod, self::supportedMethods(), true)) {
            throw ValidationException::withMessages([
                'shipping_method' => ['Selected shipping method is unavailable.'],
            ]);
        }

        $config = $this->config();
        $baseFee = $province['code'] === 'PP'
            ? $config['phnom_penh_rate']
            : $config['province_rate'];

        $threshold = $config['free_shipping_threshold'];
        $qualifiesFreeStandard = $threshold > 0 && $discountedSubtotal >= $threshold;

        if ($normalizedMethod === 'express') {
            $fee = round($baseFee + $config['express_surcharge'], 2);
            $freeShipping = false;
        } else {
            $freeShipping = $qualifiesFreeStandard;
            $fee = $freeShipping ? 0.0 : round($baseFee, 2);
        }

        return [
            'province_code' => $province['code'],
            'province_name' => $province['name_en'],
            'province_name_km' => $province['name_km'],
            'method' => $normalizedMethod,
            'fee_usd' => $fee,
            'free_shipping' => $freeShipping,
            'free_shipping_threshold' => $threshold,
        ];
    }
}
