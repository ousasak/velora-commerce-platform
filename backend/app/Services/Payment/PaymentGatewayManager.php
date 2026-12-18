<?php

namespace App\Services\Payment;

use App\Enums\Order\PaymentMethod;
use App\Models\Site\SiteSetting;
use App\Support\SiteSettingsDefaults;
use Illuminate\Validation\ValidationException;

/**
 * Resolves enabled Cambodia payment methods and gateway readiness.
 */
class PaymentGatewayManager
{
    public function __construct(
        private readonly KhqrService $khqrService,
        private readonly AbaPayWayService $abaPayWayService,
    ) {}

    /**
     * @return array<string, array{method: string, label: string, enabled: bool, provider_ready: bool, available: bool}>
     */
    public function methodAvailability(): array
    {
        $footer = SiteSetting::query()->where('group', 'footer')->first()?->data ?? [];
        $defaults = SiteSettingsDefaults::groups()['footer']['payment_methods'];
        $configured = array_replace($defaults, is_array($footer['payment_methods'] ?? null) ? $footer['payment_methods'] : []);

        $codEnabled = (bool) ($configured['cash_on_delivery'] ?? true);
        $khqrEnabled = (bool) ($configured['khqr'] ?? true);
        $abaEnabled = (bool) ($configured['aba'] ?? true);

        $khqrReady = $this->khqrService->isConfigured();
        $abaReady = $this->abaPayWayService->isConfigured();

        return [
            PaymentMethod::CashOnDelivery->value => [
                'method' => PaymentMethod::CashOnDelivery->value,
                'label' => PaymentMethod::CashOnDelivery->label(),
                'enabled' => $codEnabled,
                'provider_ready' => true,
                'available' => $codEnabled,
            ],
            PaymentMethod::Khqr->value => [
                'method' => PaymentMethod::Khqr->value,
                'label' => PaymentMethod::Khqr->label(),
                'enabled' => $khqrEnabled,
                'provider_ready' => $khqrReady,
                'available' => $khqrEnabled && $khqrReady,
            ],
            PaymentMethod::AbaPayWay->value => [
                'method' => PaymentMethod::AbaPayWay->value,
                'label' => PaymentMethod::AbaPayWay->label(),
                'enabled' => $abaEnabled,
                'provider_ready' => $abaReady,
                'available' => $abaEnabled && $abaReady,
            ],
        ];
    }

    public function assertMethodAvailableForCheckout(PaymentMethod $method): void
    {
        $methods = $this->methodAvailability();
        $entry = $methods[$method->value] ?? null;

        if (! $entry || ! $entry['enabled']) {
            throw ValidationException::withMessages([
                'payment_method' => [sprintf('%s is currently disabled.', $method->label())],
            ]);
        }

        if (! $entry['provider_ready']) {
            throw ValidationException::withMessages([
                'payment_method' => [sprintf('%s gateway credentials are not configured on the server.', $method->label())],
            ]);
        }
    }
}
