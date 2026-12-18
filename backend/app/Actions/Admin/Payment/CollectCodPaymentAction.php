<?php

namespace App\Actions\Admin\Payment;

use App\Enums\Order\PaymentMethod;
use App\Enums\Order\PaymentStatus;
use App\Models\Admin\AdminActivityLog;
use App\Models\Auth\User;
use App\Models\Order\Order;
use App\Models\Order\Payment;
use App\Models\Order\PaymentTransaction;
use App\Services\Telegram\TelegramNotificationService;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Records Cash on Delivery (COD) collection inside a locked database transaction.
 */
class CollectCodPaymentAction
{
    public function __construct(private readonly TelegramNotificationService $telegram) {}

    public function execute(Order $order, User $admin, ?string $note = null, ?string $ipAddress = null): Payment
    {
        $cleanNote = $note !== null && trim($note) !== '' ? trim($note) : null;

        $payment = DB::transaction(function () use ($order, $admin, $cleanNote, $ipAddress): Payment {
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

            if ($payment->method !== PaymentMethod::CashOnDelivery->value) {
                throw ValidationException::withMessages([
                    'payment' => ['COD collection can only be recorded for Cash on Delivery orders.'],
                ]);
            }

            if ($payment->status === PaymentStatus::Paid->value) {
                throw ValidationException::withMessages([
                    'payment' => ['COD payment has already been marked as collected.'],
                ]);
            }

            $previousStatus = $payment->status;
            $collectedAt = now();

            $payment->update([
                'status' => PaymentStatus::Paid->value,
                'paid_at' => $collectedAt,
                'verified_by' => $admin->id,
                'verified_at' => $collectedAt,
                'meta' => array_merge($payment->meta ?? [], [
                    'cod_collection_note' => $cleanNote,
                    'cod_collected_at' => $collectedAt->toISOString(),
                ]),
            ]);

            $lockedOrder->update([
                'payment_status' => PaymentStatus::Paid->value,
            ]);

            PaymentTransaction::query()->create([
                'payment_id' => $payment->id,
                'type' => 'cod_collect',
                'status' => PaymentStatus::Paid->value,
                'amount' => $payment->amount,
                'provider_reference' => $payment->payment_reference,
                'payload' => [
                    'previous_status' => $previousStatus,
                    'collected_by' => $admin->id,
                    'collected_by_name' => $admin->name,
                    'note' => $cleanNote,
                ],
            ]);

            AdminActivityLog::query()->create([
                'user_id' => $admin->id,
                'action' => 'payment.cod_collected',
                'subject_type' => Payment::class,
                'subject_id' => $payment->id,
                'properties' => [
                    'order_number' => $lockedOrder->order_number,
                    'previous_status' => $previousStatus,
                    'amount' => (float) $payment->amount,
                    'note' => $cleanNote,
                ],
                'ip_address' => $ipAddress,
            ]);

            return $payment->fresh(['transactions', 'verifier']) ?? $payment;
        });

        $this->telegram->sendPaymentLifecycleAlert(
            $order->fresh() ?? $order,
            $payment,
            'COD Payment Collected',
            $cleanNote
        );

        return $payment;
    }
}
