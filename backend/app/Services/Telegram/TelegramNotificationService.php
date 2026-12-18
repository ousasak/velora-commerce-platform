<?php

namespace App\Services\Telegram;

use App\Models\Order\Order;
use App\Models\Order\Payment;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Sends escaped HTML Telegram Bot alerts for order and payment lifecycle events.
 * Fails gracefully and never leaks bot tokens or blocks checkout.
 */
class TelegramNotificationService
{
    public function isEnabled(): bool
    {
        return (bool) config('services.telegram.enabled', false)
            && filled(config('services.telegram.bot_token'))
            && filled(config('services.telegram.chat_id'));
    }

    public function sendNewOrderAlert(Order $order): bool
    {
        if (! $this->isEnabled()) {
            return false;
        }

        // Prevent duplicate "new order" alerts atomically.
        $claimed = Order::query()
            ->where('id', $order->id)
            ->whereNull('telegram_notified_at')
            ->update(['telegram_notified_at' => now()]);

        if ($claimed === 0) {
            return false;
        }

        $order->loadMissing(['items', 'payments']);

        $lines = [
            '<b>New Velora Store Order</b>',
            '',
            '<b>Order:</b> #'.$this->e($order->order_number),
            '<b>Customer:</b> '.$this->e($order->customer_name ?? ($order->shipping_address['full_name'] ?? 'Guest')),
            '<b>Phone:</b> '.$this->e($order->customer_phone ?? '—'),
            '<b>Payment:</b> '.$this->e(strtoupper((string) $order->payment_method)),
            '<b>Payment Status:</b> '.$this->e(ucfirst((string) $order->payment_status)),
            '',
            '<b>Items:</b>',
        ];

        foreach ($order->items as $item) {
            $variantSuffix = $item->variant_name ? ' ('.$item->variant_name.')' : '';
            $lines[] = '- '.$this->e($item->product_name.$variantSuffix).' x '.$item->quantity;
        }

        $province = $order->shipping_address['province_name'] ?? ($order->shipping_address['province_code'] ?? 'Cambodia');
        $lines[] = '';
        $lines[] = '<b>Subtotal:</b> $'.number_format((float) $order->subtotal, 2);
        $lines[] = '<b>Shipping:</b> $'.number_format((float) $order->shipping_total, 2);
        $lines[] = '<b>Discount:</b> $'.number_format((float) $order->discount_total, 2);
        $lines[] = '<b>Total:</b> $'.number_format((float) $order->grand_total, 2);
        $lines[] = '';
        $lines[] = '<b>Province:</b> '.$this->e((string) $province);
        $lines[] = '<b>Order Date:</b> '.$this->e(($order->placed_at ?? $order->created_at)?->format('Y-m-d H:i') ?? now()->format('Y-m-d H:i'));

        return $this->sendMessage(implode("\n", $lines));
    }

    public function sendPaymentLifecycleAlert(Order $order, Payment $payment, string $title, ?string $note = null): bool
    {
        if (! $this->isEnabled()) {
            return false;
        }

        $lines = [
            '<b>'.$this->e($title).'</b>',
            '',
            '<b>Order:</b> #'.$this->e($order->order_number),
            '<b>Method:</b> '.$this->e(strtoupper((string) $payment->method)),
            '<b>Status:</b> '.$this->e(ucfirst((string) $payment->status)),
            '<b>Amount:</b> $'.number_format((float) $payment->amount, 2).' '.$this->e($payment->currency),
        ];

        if ($payment->transaction_id) {
            $lines[] = '<b>Transaction ID:</b> '.$this->e($payment->transaction_id);
        }
        if ($note !== null && trim($note) !== '') {
            $lines[] = '<b>Note:</b> '.$this->e(trim($note));
        }

        return $this->sendMessage(implode("\n", $lines));
    }

    private function sendMessage(string $htmlMessage): bool
    {
        $botToken = (string) config('services.telegram.bot_token');
        $chatId = (string) config('services.telegram.chat_id');
        $apiBase = rtrim((string) config('services.telegram.api_base', 'https://api.telegram.org'), '/');

        try {
            $response = Http::timeout(8)
                ->acceptJson()
                ->post("{$apiBase}/bot{$botToken}/sendMessage", [
                    'chat_id' => $chatId,
                    'text' => $htmlMessage,
                    'parse_mode' => 'HTML',
                    'disable_web_page_preview' => true,
                ]);

            if (! $response->successful()) {
                Log::warning('Telegram notification failed', ['status' => $response->status()]);

                return false;
            }

            return true;
        } catch (\Throwable $exception) {
            Log::warning('Telegram notification error', ['error' => $exception->getMessage()]);

            return false;
        }
    }

    private function e(string $value): string
    {
        return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}
