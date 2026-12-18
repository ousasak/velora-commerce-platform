<?php

namespace App\Services\Payment;

use App\Models\Order\Order;
use App\Models\Order\Payment;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Integrates with ABA Bank PayWay Purchase API and Check Transaction API (`/check-transaction-2`)
 * using Base64-encoded HMAC-SHA512 request signing.
 */
class AbaPayWayService
{
    public function isEnabled(): bool
    {
        return (bool) config('services.aba_payway.enabled', false);
    }

    public function isConfigured(): bool
    {
        return $this->isEnabled()
            && filled(config('services.aba_payway.merchant_id'))
            && filled(config('services.aba_payway.api_key'));
    }

    /**
     * Build signed form fields for the official ABA PayWay Purchase endpoint.
     *
     * @return array{endpoint: string, fields: array<string, string>}
     */
    public function buildPurchaseRequest(
        Order $order,
        Payment $payment,
        string $returnUrl,
        string $cancelUrl,
        string $continueSuccessUrl,
    ): array {
        if (! $this->isConfigured()) {
            throw new RuntimeException('ABA PayWay is not enabled or missing merchant credentials.');
        }

        $merchantId = (string) config('services.aba_payway.merchant_id');
        $apiKey = (string) config('services.aba_payway.api_key');
        $apiUrl = rtrim((string) config('services.aba_payway.api_url'), '/');

        $reqTime = gmdate('YmdHis');
        $tranId = (string) $payment->payment_reference;
        $amount = number_format((float) $order->grand_total, 2, '.', '');
        $currency = strtoupper((string) $order->currency ?: 'USD');

        $items = $order->relationLoaded('items')
            ? $order->items->map(fn ($item): array => [
                'name' => $item->product_name,
                'quantity' => (int) $item->quantity,
                'price' => (float) $item->unit_price,
            ])->values()->all()
            : [];
        $encodedItems = base64_encode(json_encode($items, JSON_THROW_ON_ERROR));

        $nameParts = preg_split('/\s+/', trim((string) ($order->customer_name ?: 'Customer')), 2) ?: ['Customer'];
        $firstname = $nameParts[0] ?? 'Customer';
        $lastname = $nameParts[1] ?? $firstname;
        $email = (string) ($order->customer_email ?? '');
        $phone = (string) ($order->customer_phone ?? '');
        $shipping = number_format((float) $order->shipping_total, 2, '.', '');
        $type = 'purchase';
        $paymentOption = 'abapay_khqr';
        $encodedReturnUrl = base64_encode($returnUrl);
        $returnDeeplink = '';
        $customFields = '';
        $returnParams = base64_encode(json_encode([
            'order_number' => $order->order_number,
            'payment_reference' => $tranId,
        ], JSON_THROW_ON_ERROR));
        $payout = '';
        $lifetime = '30';
        $additionalParams = '';
        $googlePayToken = '';
        $skipSuccessPage = '';

        // Official 24-field concatenation order for PayWay /purchase HMAC-SHA512
        $b4hash = $reqTime
            .$merchantId
            .$tranId
            .$amount
            .$encodedItems
            .$shipping
            .$firstname
            .$lastname
            .$email
            .$phone
            .$type
            .$paymentOption
            .$encodedReturnUrl
            .$cancelUrl
            .$continueSuccessUrl
            .$returnDeeplink
            .$currency
            .$customFields
            .$returnParams
            .$payout
            .$lifetime
            .$additionalParams
            .$googlePayToken
            .$skipSuccessPage;

        $hash = base64_encode(hash_hmac('sha512', $b4hash, $apiKey, true));

        return [
            'endpoint' => "{$apiUrl}/api/payment-gateway/v1/payments/purchase",
            'fields' => [
                'req_time' => $reqTime,
                'merchant_id' => $merchantId,
                'tran_id' => $tranId,
                'amount' => $amount,
                'items' => $encodedItems,
                'shipping' => $shipping,
                'firstname' => $firstname,
                'lastname' => $lastname,
                'email' => $email,
                'phone' => $phone,
                'type' => $type,
                'payment_option' => $paymentOption,
                'return_url' => $encodedReturnUrl,
                'cancel_url' => $cancelUrl,
                'continue_success_url' => $continueSuccessUrl,
                'return_deeplink' => $returnDeeplink,
                'currency' => $currency,
                'custom_fields' => $customFields,
                'return_params' => $returnParams,
                'payout' => $payout,
                'lifetime' => $lifetime,
                'additional_params' => $additionalParams,
                'google_pay_token' => $googlePayToken,
                'skip_success_page' => $skipSuccessPage,
                'hash' => $hash,
            ],
        ];
    }

    /**
     * Validate an incoming ABA PayWay pushback/webhook signature when present.
     *
     * @param  array<string, mixed>  $payload
     */
    public function verifyCallbackSignature(array $payload): bool
    {
        $apiKey = (string) config('services.aba_payway.api_key');
        if ($apiKey === '') {
            return false;
        }

        $providedHash = (string) ($payload['hash'] ?? '');
        $tranId = (string) ($payload['tran_id'] ?? '');
        if ($providedHash === '' || $tranId === '') {
            return false;
        }

        $reqTime = (string) ($payload['req_time'] ?? '');
        $merchantId = (string) ($payload['merchant_id'] ?? config('services.aba_payway.merchant_id'));
        $status = (string) ($payload['status'] ?? '');

        $candidates = [
            base64_encode(hash_hmac('sha512', $tranId.$status, $apiKey, true)),
            base64_encode(hash_hmac('sha512', $reqTime.$merchantId.$tranId, $apiKey, true)),
        ];

        foreach ($candidates as $expected) {
            if (hash_equals($expected, $providedHash)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Query ABA PayWay `/check-transaction-2` independently to verify payment state.
     *
     * @return array{
     *   verified: bool,
     *   status: string,
     *   message: string,
     *   transaction_id?: string,
     *   raw?: array<string, mixed>
     * }
     */
    public function checkTransaction(Payment $payment): array
    {
        if ($payment->status === 'paid') {
            return [
                'verified' => true,
                'status' => 'paid',
                'message' => 'Payment has already been verified.',
                'transaction_id' => (string) $payment->transaction_id,
            ];
        }

        if (! $this->isConfigured()) {
            return [
                'verified' => false,
                'status' => 'unavailable',
                'message' => 'ABA PayWay gateway is not configured on the server.',
            ];
        }

        $merchantId = (string) config('services.aba_payway.merchant_id');
        $apiKey = (string) config('services.aba_payway.api_key');
        $apiUrl = rtrim((string) config('services.aba_payway.api_url'), '/');
        $tranId = (string) $payment->payment_reference;

        if ($tranId === '') {
            return [
                'verified' => false,
                'status' => 'failed',
                'message' => 'Payment reference is missing.',
            ];
        }

        $reqTime = gmdate('YmdHis');
        $hash = base64_encode(hash_hmac('sha512', $reqTime.$merchantId.$tranId, $apiKey, true));

        try {
            $response = Http::timeout(10)
                ->acceptJson()
                ->post("{$apiUrl}/api/payment-gateway/v1/payments/check-transaction-2", [
                    'req_time' => $reqTime,
                    'merchant_id' => $merchantId,
                    'tran_id' => $tranId,
                    'hash' => $hash,
                ]);
        } catch (\Throwable) {
            return [
                'verified' => false,
                'status' => 'provider_unavailable',
                'message' => 'Unable to reach ABA PayWay verification server.',
            ];
        }

        if (! $response->successful()) {
            return [
                'verified' => false,
                'status' => 'provider_unavailable',
                'message' => sprintf('ABA PayWay verification returned HTTP %d.', $response->status()),
            ];
        }

        $body = $response->json();
        if (! is_array($body)) {
            return [
                'verified' => false,
                'status' => 'provider_unavailable',
                'message' => 'Invalid response received from ABA PayWay.',
            ];
        }

        $execCode = (string) ($body['status']['code'] ?? '');
        $data = $body['data'] ?? null;
        if ($execCode !== '0' && $execCode !== '00') {
            return [
                'verified' => false,
                'status' => 'pending',
                'message' => (string) ($body['status']['message'] ?? 'Transaction inquiry pending.'),
                'raw' => $body,
            ];
        }

        if (! is_array($data)) {
            return [
                'verified' => false,
                'status' => 'pending',
                'message' => 'Transaction data not available yet.',
                'raw' => $body,
            ];
        }

        $statusCode = $data['payment_status_code'] ?? null;
        $statusLabel = strtoupper((string) ($data['payment_status'] ?? ''));

        if ($statusLabel === 'APPROVED' || $statusCode === 0 || $statusCode === '0') {
            $expectedCurrency = strtoupper((string) ($payment->currency ?: 'USD'));
            $actualCurrency = strtoupper((string) ($data['payment_currency'] ?? $data['currency'] ?? $expectedCurrency));
            if ($actualCurrency !== $expectedCurrency) {
                return [
                    'verified' => false,
                    'status' => 'failed',
                    'message' => 'Transaction currency does not match order currency.',
                    'raw' => $body,
                ];
            }

            $expectedAmount = round((float) $payment->amount, 2);
            $actualAmount = round((float) ($data['total_amount'] ?? $data['payment_amount'] ?? $data['amount'] ?? 0), 2);
            if (abs($actualAmount - $expectedAmount) > 0.01) {
                return [
                    'verified' => false,
                    'status' => 'failed',
                    'message' => 'Paid amount does not match the required order total.',
                    'raw' => $body,
                ];
            }

            $providerTranId = trim((string) ($data['apv'] ?? $data['tran_id'] ?? $tranId));
            $duplicate = Payment::query()
                ->where('provider', 'aba_payway')
                ->where('transaction_id', $providerTranId)
                ->where('id', '!=', $payment->id)
                ->exists();

            if ($duplicate) {
                return [
                    'verified' => false,
                    'status' => 'failed',
                    'message' => 'This PayWay transaction has already been applied to another order.',
                    'raw' => $body,
                ];
            }

            return [
                'verified' => true,
                'status' => 'paid',
                'message' => 'ABA PayWay payment verified successfully.',
                'transaction_id' => $providerTranId,
                'raw' => $body,
            ];
        }

        if (in_array($statusLabel, ['DECLINED', 'FAILED', 'CANCELLED', 'EXPIRED'], true)) {
            $mapped = match ($statusLabel) {
                'CANCELLED' => 'cancelled',
                'EXPIRED' => 'expired',
                default => 'failed',
            };

            return [
                'verified' => false,
                'status' => $mapped,
                'message' => sprintf('ABA PayWay transaction %s.', strtolower($statusLabel)),
                'raw' => $body,
            ];
        }

        return [
            'verified' => false,
            'status' => 'pending',
            'message' => 'ABA PayWay payment is still pending.',
            'raw' => $body,
        ];
    }
}
