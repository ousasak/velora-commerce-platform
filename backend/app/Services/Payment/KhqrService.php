<?php

namespace App\Services\Payment;

use App\Models\Order\Order;
use App\Models\Order\Payment;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Generates NBC EMVCo-compliant KHQR dynamic payloads and verifies transactions
 * against the official Bakong Open API (`/v1/check_transaction_by_md5`).
 */
class KhqrService
{
    public function isEnabled(): bool
    {
        return (bool) config('services.bakong.enabled', false);
    }

    public function isConfigured(): bool
    {
        return $this->isEnabled()
            && filled(config('services.bakong.token'))
            && filled(config('services.bakong.account_id'));
    }

    /**
     * Generate an EMVCo KHQR payload string, MD5 hash, and expiration timestamp.
     *
     * @return array{qr_payload: string, qr_md5: string, expires_at: CarbonImmutable, currency: string, amount: float}
     */
    public function generateQrForOrder(Order $order, string $paymentReference): array
    {
        if (! $this->isConfigured()) {
            throw new RuntimeException('Bakong KHQR is not enabled or missing merchant credentials.');
        }

        $accountId = trim((string) config('services.bakong.account_id'));
        $merchantName = substr(trim((string) config('services.bakong.merchant_name', 'Velora Store')), 0, 25);
        $merchantCity = substr(strtoupper(trim((string) config('services.bakong.merchant_city', 'PHNOM PENH'))), 0, 15);
        $currency = strtoupper((string) config('services.bakong.currency', 'USD'));
        $ttlMinutes = max(1, (int) config('services.bakong.qr_ttl_minutes', 15));

        $amountUsd = round((float) $order->grand_total, 2);
        $amount = $currency === 'KHR' ? round($amountUsd * 4100) : $amountUsd;
        $formattedAmount = $currency === 'KHR'
            ? (string) (int) $amount
            : number_format($amount, 2, '.', '');
        $currencyCode = $currency === 'KHR' ? '116' : '840';

        $createdAt = CarbonImmutable::now('UTC');
        $expiresAt = $createdAt->addMinutes($ttlMinutes);
        $createdMs = (string) ($createdAt->getTimestamp() * 1000);
        $expiresMs = (string) ($expiresAt->getTimestamp() * 1000);

        $tags = [];
        $tags['00'] = $this->tlv('00', '01');
        $tags['01'] = $this->tlv('01', '12'); // Dynamic QR
        $tags['29'] = $this->tlv('29', $this->tlv('00', $accountId));
        $tags['52'] = $this->tlv('52', '5999');
        $tags['53'] = $this->tlv('53', $currencyCode);
        $tags['54'] = $this->tlv('54', $formattedAmount);
        $tags['58'] = $this->tlv('58', 'KH');
        $tags['59'] = $this->tlv('59', $merchantName !== '' ? $merchantName : 'Velora Store');
        $tags['60'] = $this->tlv('60', $merchantCity !== '' ? $merchantCity : 'PHNOM PENH');
        $tags['62'] = $this->tlv('62', $this->tlv('01', substr($paymentReference, 0, 25)));
        $tags['99'] = $this->tlv('99', $this->tlv('00', $createdMs).$this->tlv('01', $expiresMs));

        ksort($tags, SORT_STRING);
        $payloadWithoutCrc = implode('', $tags).'6304';
        $qrPayload = $payloadWithoutCrc.$this->crc16($payloadWithoutCrc);

        return [
            'qr_payload' => $qrPayload,
            'qr_md5' => md5($qrPayload),
            'expires_at' => $expiresAt,
            'currency' => $currency,
            'amount' => (float) $formattedAmount,
        ];
    }

    /**
     * Verify a pending KHQR payment via Bakong Open API `POST /v1/check_transaction_by_md5`.
     *
     * @return array{
     *   verified: bool,
     *   status: string,
     *   message: string,
     *   transaction_id?: string,
     *   raw?: array<string, mixed>
     * }
     */
    public function verifyPayment(Payment $payment): array
    {
        if ($payment->status === 'paid') {
            return [
                'verified' => true,
                'status' => 'paid',
                'message' => 'Payment has already been verified.',
                'transaction_id' => (string) $payment->transaction_id,
            ];
        }

        if ($payment->expires_at && $payment->expires_at->isPast()) {
            return [
                'verified' => false,
                'status' => 'expired',
                'message' => 'This KHQR code has expired. Please generate a new QR code.',
            ];
        }

        if (! $this->isConfigured()) {
            return [
                'verified' => false,
                'status' => 'unavailable',
                'message' => 'Bakong KHQR gateway is not configured on the server.',
            ];
        }

        if (blank($payment->qr_md5)) {
            return [
                'verified' => false,
                'status' => 'failed',
                'message' => 'KHQR transaction fingerprint is missing.',
            ];
        }

        $baseUrl = rtrim((string) config('services.bakong.base_url'), '/');
        $token = (string) config('services.bakong.token');

        try {
            $response = Http::timeout(10)
                ->acceptJson()
                ->withToken($token)
                ->post("{$baseUrl}/v1/check_transaction_by_md5", [
                    'md5' => $payment->qr_md5,
                ]);
        } catch (\Throwable $exception) {
            return [
                'verified' => false,
                'status' => 'provider_unavailable',
                'message' => 'Unable to reach Bakong verification server.',
            ];
        }

        if (! $response->successful()) {
            return [
                'verified' => false,
                'status' => 'provider_unavailable',
                'message' => sprintf('Bakong verification returned HTTP %d.', $response->status()),
            ];
        }

        $body = $response->json();
        if (! is_array($body)) {
            return [
                'verified' => false,
                'status' => 'provider_unavailable',
                'message' => 'Invalid response received from Bakong verification API.',
            ];
        }

        // Official Bakong Open API uses responseCode === 0 or status.code === 0.
        $code = $body['responseCode'] ?? ($body['status']['code'] ?? null);
        $data = $body['data'] ?? null;

        if ((int) $code !== 0 || ! is_array($data) || $data === []) {
            return [
                'verified' => false,
                'status' => 'pending',
                'message' => (string) ($body['responseMessage'] ?? ($body['status']['message'] ?? 'Payment not received yet.')),
                'raw' => $body,
            ];
        }

        $expectedAccount = trim((string) config('services.bakong.account_id'));
        $toAccount = trim((string) ($data['toAccountId'] ?? ''));
        if ($expectedAccount !== '' && $toAccount !== '' && strcasecmp($toAccount, $expectedAccount) !== 0) {
            return [
                'verified' => false,
                'status' => 'failed',
                'message' => 'Recipient Bakong account mismatch.',
                'raw' => $body,
            ];
        }

        $expectedCurrency = strtoupper((string) ($payment->meta['qr_currency'] ?? $payment->currency ?? 'USD'));
        $actualCurrency = strtoupper((string) ($data['currency'] ?? $expectedCurrency));
        if ($actualCurrency !== $expectedCurrency) {
            return [
                'verified' => false,
                'status' => 'failed',
                'message' => 'Transaction currency does not match order currency.',
                'raw' => $body,
            ];
        }

        $expectedAmount = round((float) ($payment->meta['qr_amount'] ?? $payment->amount), 2);
        $actualAmount = round((float) ($data['amount'] ?? 0), 2);
        if (abs($actualAmount - $expectedAmount) > 0.01) {
            return [
                'verified' => false,
                'status' => 'failed',
                'message' => 'Paid amount does not match the required order amount.',
                'raw' => $body,
            ];
        }

        $tranId = trim((string) ($data['tranId'] ?? ($data['hash'] ?? '')));
        if ($tranId === '') {
            return [
                'verified' => false,
                'status' => 'failed',
                'message' => 'Bakong transaction ID is missing from verification payload.',
                'raw' => $body,
            ];
        }

        $duplicate = Payment::query()
            ->where('provider', 'bakong')
            ->where('transaction_id', $tranId)
            ->where('id', '!=', $payment->id)
            ->exists();

        if ($duplicate) {
            return [
                'verified' => false,
                'status' => 'failed',
                'message' => 'This Bakong transaction has already been applied to another order.',
                'raw' => $body,
            ];
        }

        return [
            'verified' => true,
            'status' => 'paid',
            'message' => 'KHQR payment verified successfully.',
            'transaction_id' => $tranId,
            'raw' => $body,
        ];
    }

    private function tlv(string $tag, string $value): string
    {
        $length = str_pad((string) strlen($value), 2, '0', STR_PAD_LEFT);

        return $tag.$length.$value;
    }

    private function crc16(string $payload): string
    {
        $crc = 0xFFFF;
        $length = strlen($payload);

        for ($i = 0; $i < $length; $i++) {
            $crc ^= (ord($payload[$i]) << 8);
            for ($j = 0; $j < 8; $j++) {
                $crc = (($crc & 0x8000) !== 0)
                    ? (($crc << 1) ^ 0x1021)
                    : ($crc << 1);
                $crc &= 0xFFFF;
            }
        }

        return strtoupper(str_pad(dechex($crc), 4, '0', STR_PAD_LEFT));
    }
}
