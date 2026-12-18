<?php

namespace App\Http\Resources\Order;

use App\Models\Order\Payment;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Payment */
class PaymentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $isExpired = $this->status === 'expired'
            || ($this->status === 'pending' && $this->expires_at !== null && $this->expires_at->isPast());

        return [
            'id' => $this->id,
            'order_id' => $this->order_id,
            'provider' => $this->provider,
            'method' => $this->method,
            'payment_reference' => $this->payment_reference,
            'status' => $isExpired ? 'expired' : $this->status,
            'amount' => (float) $this->amount,
            'currency' => $this->currency,
            'transaction_id' => $this->transaction_id,
            'qr_payload' => $this->qr_payload,
            'qr_image_url' => $this->qr_image_url,
            'checkout_url' => $this->checkout_url,
            'has_receipt' => filled($this->receipt_path) || filled($this->receipt_url),
            'receipt_uploaded_at' => $this->receipt_uploaded_at?->toISOString(),
            'proof_status' => $this->proof_status,
            'rejection_reason' => $this->rejection_reason,
            'failure_reason' => $this->failure_reason,
            'expires_at' => $this->expires_at?->toISOString(),
            'paid_at' => $this->paid_at?->toISOString(),
            'verified_at' => $this->verified_at?->toISOString(),
            'verified_by' => $this->whenLoaded('verifier', fn () => $this->verifier ? [
                'id' => $this->verifier->id,
                'name' => $this->verifier->name,
            ] : null),
            'transactions' => $this->whenLoaded('transactions', fn () => $this->transactions->map(fn ($tx) => [
                'id' => $tx->id,
                'type' => $tx->type,
                'status' => $tx->status,
                'amount' => (float) $tx->amount,
                'provider_reference' => $tx->provider_reference,
                'payload' => $tx->payload,
                'created_at' => $tx->created_at?->toISOString(),
            ])->values()->all()),
        ];
    }
}
