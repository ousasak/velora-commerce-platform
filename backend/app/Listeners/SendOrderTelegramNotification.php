<?php

namespace App\Listeners;

use App\Events\OrderPlaced;
use App\Services\Telegram\TelegramNotificationService;
use Illuminate\Contracts\Queue\ShouldQueue;

class SendOrderTelegramNotification implements ShouldQueue
{
    public bool $afterCommit = true;

    public int $tries = 3;

    /**
     * @return list<int>
     */
    public function backoff(): array
    {
        return [10, 30, 60];
    }

    public function __construct(private readonly TelegramNotificationService $telegram) {}

    public function handle(OrderPlaced $event): void
    {
        $this->telegram->sendNewOrderAlert($event->order);
    }
}
