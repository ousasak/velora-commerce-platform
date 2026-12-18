<?php

namespace App\Models\Order;

use App\Models\Auth\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Payment extends Model
{
    protected $fillable = [
        'order_id',
        'provider',
        'method',
        'payment_reference',
        'status',
        'amount',
        'currency',
        'transaction_id',
        'qr_payload',
        'qr_md5',
        'qr_image_url',
        'checkout_url',
        'receipt_path',
        'receipt_url',
        'receipt_uploaded_at',
        'proof_status',
        'rejection_reason',
        'verified_by',
        'verified_at',
        'meta',
        'paid_at',
        'expires_at',
        'failure_reason',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'meta' => 'array',
            'receipt_uploaded_at' => 'datetime',
            'verified_at' => 'datetime',
            'paid_at' => 'datetime',
            'expires_at' => 'datetime',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function verifier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verified_by');
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(PaymentTransaction::class)->latest('id');
    }
}
