<?php

namespace App\Models\Catalog;

use App\Models\Auth\User;
use App\Models\Order\Order;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class StockMovement extends Model
{
    protected $fillable = [
        'inventory_id',
        'product_id',
        'product_variant_id',
        'user_id',
        'order_id',
        'type',
        'quantity_before',
        'quantity_delta',
        'quantity_after',
        'reason',
        'meta',
    ];

    protected function casts(): array
    {
        return [
            'quantity_before' => 'integer',
            'quantity_delta' => 'integer',
            'quantity_after' => 'integer',
            'meta' => 'array',
        ];
    }

    public function inventory(): BelongsTo
    {
        return $this->belongsTo(Inventory::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'product_variant_id');
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }
}
