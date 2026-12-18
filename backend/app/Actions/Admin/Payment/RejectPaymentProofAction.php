<?php

namespace App\Actions\Admin\Payment;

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
 * Rejects an unverified payment proof with an auditable reason.
 */
class RejectPaymentProofAction
{
    public function __construct(private readonly TelegramNotificationService $telegram) {}

    public function execute(Order $order, User $admin, string $reason, ?string $ipAddress = null): Payment
    {
        $cleanReason = trim($reason);

        $payment = DB::transaction(function () use ($order, $admin, $cleanReason, $ipAddress): Payment {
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
                    'payment' => ['An already-paid payment cannot be rejected.'],
                ]);
            }

            $previousStatus = $payment->status;

            $payment->update([
                'proof_status' => 'rejected',
                'rejection_reason' => $cleanReason,
                'verified_by' => $admin->id,
                'verified_at' => now(),
                'failure_reason' => $cleanReason,
            ]);

            PaymentTransaction::query()->create([
                'payment_id' => $payment->id,
                'type' => 'admin_reject',
                'status' => 'rejected',
                'amount' => $payment->amount,
                'provider_reference' => $payment->payment_reference,
                'payload' => [
                    'previous_status' => $previousStatus,
                    'reason' => $cleanReason,
                    'admin_id' => $admin->id,
                    'admin_name' => $admin->name,
                ],
            ]);

            AdminActivityLog::query()->create([
                'user_id' => $admin->id,
                'action' => 'payment.proof_rejected',
                'subject_type' => Payment::class,
                'subject_id' => $payment->id,
                'properties' => [
                    'order_number' => $lockedOrder->order_number,
                    'previous_status' => $previousStatus,
                    'reason' => $cleanReason,
                ],
                'ip_address' => $ipAddress,
            ]);

            return $payment->fresh(['transactions', 'verifier']) ?? $payment;
        });

        $this->telegram->sendPaymentLifecycleAlert(
            $order->fresh() ?? $order,
            $payment,
            'Payment Proof Rejected',
            $cleanReason
        );

        return $payment;
    }
}
