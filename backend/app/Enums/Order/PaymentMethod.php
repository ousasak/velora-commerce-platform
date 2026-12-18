<?php

namespace App\Enums\Order;

enum PaymentMethod: string
{
    case CashOnDelivery = 'cash_on_delivery';
    case Khqr = 'khqr';
    case AbaPayWay = 'aba_payway';

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    public function provider(): string
    {
        return match ($this) {
            self::CashOnDelivery => 'cod',
            self::Khqr => 'bakong',
            self::AbaPayWay => 'aba_payway',
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::CashOnDelivery => 'Cash on Delivery (COD)',
            self::Khqr => 'KHQR (Bakong)',
            self::AbaPayWay => 'ABA PayWay',
        };
    }
}
