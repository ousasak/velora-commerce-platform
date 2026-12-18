<?php

namespace App\Actions\Admin\Payment;

use App\Enums\Order\OrderStatus;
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
 * Verifies a pending manual/proof payment as an authorized administrator.
 */
class VerifyManualPaymentAction
{
    public function __construct(private readonly TelegramNotificationService $telegram) {}

    public function execute(Order $order, User $admin, ?string $transactionId = null, ?string $note = null, ?string $ipAddress = null): Payment
    {
        $payment = DB::transaction(function () use ($order, $admin, $transactionId, $note, $ipAddress): Payment {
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
                throw ValidationException::withMessages([
                    'payment' => ['This payment has already been verified and marked paid.'],
                ]);
            }

            $cleanTransactionId = $transactionId !== null && trim($transactionId) !== ''
                ? trim($transactionId)
                : $payment->transaction_id;

            if ($cleanTransactionId !== null) {
                $duplicate = Payment::query()
                    ->where('provider', $payment->provider)
                    ->where('transaction_id', $cleanTransactionId)
                    ->where('id', '!=', $payment->id)
                    ->exists();

                if ($duplicate) {
                    throw ValidationException::withMessages([
                        'transaction_id' => ['This transaction ID is already linked to another payment.'],
                    ]);
                }
            }

            $previousStatus = $payment->status;

            $payment->update([
                'status' => PaymentStatus::Paid->value,
                'transaction_id' => $cleanTransactionId,
                'proof_status' => $payment->receipt_path ? 'approved' : $payment->proof_status,
                'rejection_reason' => null,
                'verified_by' => $admin->id,
                'verified_at' => now(),
                'paid_at' => $payment->paid_at ?? now(),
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
                'type' => 'admin_verify',
                'status' => PaymentStatus::Paid->value,
                'amount' => $payment->amount,
                'provider_reference' => $cleanTransactionId ?? $payment->payment_reference,
                'payload' => [
                    'previous_status' => $previousStatus,
                    'admin_id' => $admin->id,
                    'admin_name' => $admin->name,
                    'note' => $note,
                ],
            ]);

            AdminActivityLog::query()->create([
                'user_id' => $admin->id,
                'action' => 'payment.verified',
                'subject_type' => Payment::class,
                'subject_id' => $payment->id,
                'properties' => [
                    'order_number' => $lockedOrder->order_number,
                    'previous_status' => $previousStatus,
                    'new_status' => PaymentStatus::Paid->value,
                    'transaction_id' => $cleanTransactionId,
                    'note' => $note,
                ],
                'ip_address' => $ipAddress,
            ]);

            return $payment->fresh(['transactions', 'verifier']) ?? $payment;
        });

        $this->telegram->sendPaymentLifecycleAlert(
            $order->fresh() ?? $order,
            $payment,
            'Payment Verified by Admin',
            $note
        );

        return $payment;
    }
}
