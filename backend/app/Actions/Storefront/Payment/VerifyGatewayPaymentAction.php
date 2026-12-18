<?php

namespace App\Actions\Storefront\Payment;

use App\Enums\Order\OrderStatus;
use App\Enums\Order\PaymentMethod;
use App\Enums\Order\PaymentStatus;
use App\Models\Order\Order;
use App\Models\Order\Payment;
use App\Models\Order\PaymentTransaction;
use App\Services\Payment\AbaPayWayService;
use App\Services\Payment\KhqrService;
use App\Services\Telegram\TelegramNotificationService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Handles gateway payment re-initialization and server-side verification for KHQR and ABA PayWay.
 */
class VerifyGatewayPaymentAction
{
    public function __construct(
        private readonly KhqrService $khqrService,
        private readonly AbaPayWayService $abaPayWayService,
        private readonly TelegramNotificationService $telegram,
    ) {}

    /**
     * Re-initialize an expired or pending KHQR / ABA PayWay payment session.
     *
     * @return array{payment: Payment, aba_checkout: ?array{endpoint: string, fields: array<string, string>}}
     */
    public function initialize(Order $order, ?string $returnUrl = null, ?string $cancelUrl = null): array
    {
        $payment = DB::transaction(function () use ($order): Payment {
            /** @var ?Payment $payment */
            $payment = Payment::query()
                ->where('order_id', $order->id)
                ->latest('id')
                ->lockForUpdate()
                ->first();

            if (! $payment) {
                throw ValidationException::withMessages([
                    'payment' => ['No payment record exists for this order.'],
                ]);
            }

            if ($payment->status === PaymentStatus::Paid->value) {
                throw ValidationException::withMessages([
                    'payment' => ['This order has already been paid.'],
                ]);
            }

            if ($payment->method === PaymentMethod::Khqr->value) {
                $needsNewQr = blank($payment->qr_payload)
                    || ($payment->expires_at && $payment->expires_at->isPast())
                    || in_array($payment->status, [PaymentStatus::Expired->value, PaymentStatus::Failed->value, PaymentStatus::Cancelled->value], true);

                if ($needsNewQr) {
                    $newRef = 'KHQR'.now()->format('YmdHis').strtoupper(Str::random(4));
                    $qr = $this->khqrService->generateQrForOrder($order, $newRef);

                    $payment->update([
                        'payment_reference' => $newRef,
                        'status' => PaymentStatus::Pending->value,
                        'qr_payload' => $qr['qr_payload'],
                        'qr_md5' => $qr['qr_md5'],
                        'expires_at' => $qr['expires_at'],
                        'failure_reason' => null,
                        'meta' => array_merge($payment->meta ?? [], [
                            'qr_currency' => $qr['currency'],
                            'qr_amount' => $qr['amount'],
                        ]),
                    ]);

                    PaymentTransaction::query()->create([
                        'payment_id' => $payment->id,
                        'type' => 'initialize',
                        'status' => PaymentStatus::Pending->value,
                        'amount' => $payment->amount,
                        'provider_reference' => $newRef,
                        'payload' => ['regenerated' => true],
                    ]);
                }
            } elseif ($payment->method === PaymentMethod::AbaPayWay->value) {
                if (! $this->abaPayWayService->isConfigured()) {
                    throw ValidationException::withMessages([
                        'payment' => ['ABA PayWay gateway is not configured on the server.'],
                    ]);
                }

                if ($payment->status === PaymentStatus::Pending->value) {
                    $payment->update(['status' => PaymentStatus::Processing->value]);
                }
            }

            return $payment->fresh(['transactions']) ?? $payment;
        });

        $abaCheckout = null;
        if ($payment->method === PaymentMethod::AbaPayWay->value && $payment->status !== PaymentStatus::Paid->value) {
            $order->loadMissing('items');
            $frontendOrigin = rtrim((string) config('app.frontend_user_url', env('FRONTEND_USER_URL', 'http://localhost:3000')), '/');
            $guestSuffix = $order->guest_access_token ? '?token='.urlencode($order->guest_access_token) : '';
            $defaultReturn = "{$frontendOrigin}/checkout/success/{$order->order_number}{$guestSuffix}";

            $abaCheckout = $this->abaPayWayService->buildPurchaseRequest(
                $order,
                $payment,
                $returnUrl ?: $defaultReturn,
                $cancelUrl ?: $defaultReturn,
                $returnUrl ?: $defaultReturn,
            );
        }

        return [
            'payment' => $payment,
            'aba_checkout' => $abaCheckout,
        ];
    }

    /**
     * Perform authoritative server-side verification with Bakong KHQR or ABA PayWay.
     *
     * @return array{verified: bool, status: string, message: string, payment: Payment, order: Order}
     */
    public function verify(Order $order, ?array $callbackPayload = null): array
    {
        $becamePaid = false;

        $outcome = DB::transaction(function () use ($order, $callbackPayload, &$becamePaid): array {
            /** @var Order $lockedOrder */
            $lockedOrder = Order::query()
                ->where('id', $order->id)
                ->lockForUpdate()
                ->firstOrFail();

            /** @var ?Payment $payment */
            $payment = Payment::query()
                ->where('order_id', $lockedOrder->id)
                ->latest('id')
                ->lockForUpdate()
                ->first();

            if (! $payment) {
                throw ValidationException::withMessages([
                    'payment' => ['No payment record found for this order.'],
                ]);
            }

            if ($payment->status === PaymentStatus::Paid->value) {
                return [
                    'verified' => true,
                    'status' => 'paid',
                    'message' => 'Payment has already been verified.',
                    'payment' => $payment->load('transactions'),
                    'order' => $lockedOrder,
                ];
            }

            $result = match ($payment->method) {
                PaymentMethod::Khqr->value => $this->khqrService->verifyPayment($payment),
                PaymentMethod::AbaPayWay->value => $this->abaPayWayService->checkTransaction($payment),
                default => [
                    'verified' => false,
                    'status' => $payment->status,
                    'message' => 'This payment method requires manual or delivery verification.',
                ],
            };

            if ($result['verified']) {
                $payment->update([
                    'status' => PaymentStatus::Paid->value,
                    'transaction_id' => $result['transaction_id'] ?? $payment->transaction_id,
                    'paid_at' => now(),
                    'verified_at' => now(),
                    'failure_reason' => null,
                ]);

                $nextOrderStatus = $lockedOrder->status === OrderStatus::Pending->value
                    ? OrderStatus::Confirmed->value
                    : $lockedOrder->status;

                $lockedOrder->update([
                    'payment_status' => PaymentStatus::Paid->value,
                    'status' => $nextOrderStatus,
                ]);

                PaymentTransaction::query()->create([
                    'payment_id' => $payment->id,
                    'type' => 'verify',
                    'status' => PaymentStatus::Paid->value,
                    'amount' => $payment->amount,
                    'provider_reference' => $result['transaction_id'] ?? $payment->payment_reference,
                    'payload' => [
                        'provider_response' => $result['raw'] ?? null,
                        'callback' => $callbackPayload,
                    ],
                ]);

                $becamePaid = true;
            } else {
                $status = (string) $result['status'];
                if (in_array($status, [PaymentStatus::Expired->value, PaymentStatus::Failed->value, PaymentStatus::Cancelled->value], true)) {
                    $payment->update([
                        'status' => $status,
                        'failure_reason' => $result['message'],
                    ]);

                    if ($status === PaymentStatus::Failed->value) {
                        $lockedOrder->update(['payment_status' => PaymentStatus::Failed->value]);
                    }
                }

                if ($status !== 'unavailable' && $status !== 'provider_unavailable') {
                    PaymentTransaction::query()->create([
                        'payment_id' => $payment->id,
                        'type' => 'verify',
                        'status' => $status,
                        'amount' => $payment->amount,
                        'provider_reference' => $payment->payment_reference,
                        'payload' => [
                            'message' => $result['message'],
                            'provider_response' => $result['raw'] ?? null,
                        ],
                    ]);
                }
            }

            return [
                'verified' => (bool) $result['verified'],
                'status' => (string) $result['status'],
                'message' => (string) $result['message'],
                'payment' => $payment->fresh(['transactions']) ?? $payment,
                'order' => $lockedOrder->fresh() ?? $lockedOrder,
            ];
        });

        if ($becamePaid) {
            $this->telegram->sendPaymentLifecycleAlert(
                $outcome['order'],
                $outcome['payment'],
                'Payment Confirmed'
            );
        }

        return $outcome;
    }
}
