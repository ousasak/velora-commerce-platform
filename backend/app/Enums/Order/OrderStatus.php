<?php

namespace App\Enums\Order;

enum OrderStatus: string
{
    case Pending = 'pending';
    case Confirmed = 'confirmed';
    case Processing = 'processing';
    case Shipped = 'shipped';
    case Delivered = 'delivered';
    case Cancelled = 'cancelled';
    case Canceled = 'canceled';
    case Refunded = 'refunded';

    /**
     * @return list<string>
     */
    public static function adminEditableValues(): array
    {
        return [
            self::Pending->value,
            self::Confirmed->value,
            self::Processing->value,
            self::Shipped->value,
            self::Delivered->value,
            self::Cancelled->value,
            self::Refunded->value,
        ];
    }

    /**
     * @return list<string>
     */
    public static function cancelledValues(): array
    {
        return [
            self::Cancelled->value,
            self::Canceled->value,
            self::Refunded->value,
        ];
    }
}
