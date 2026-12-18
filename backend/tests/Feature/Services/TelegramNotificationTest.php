<?php

namespace Tests\Feature\Services;

use App\Listeners\SendOrderTelegramNotification;
use App\Models\Catalog\Inventory;
use App\Models\Catalog\Product;
use App\Models\Catalog\ProductVariant;
use App\Models\Order\Order;
use App\Services\Telegram\TelegramNotificationService;
use Database\Seeders\Core\RolePermissionSeeder;
use Illuminate\Events\CallQueuedListener;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class TelegramNotificationTest extends TestCase
{
    use DatabaseMigrations;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_order_placed_queues_telegram_listener(): void
    {
        Queue::fake();

        config()->set('services.telegram.enabled', true);
        config()->set('services.telegram.bot_token', 'test-bot-token');
        config()->set('services.telegram.chat_id', '-100123456789');

        [$product, $variant] = $this->createProduct();

        $this->postJson('/api/v1/checkout', [
            'idempotency_key' => 'tg-queue-001',
            'customer' => [
                'name' => 'Kalyan Sok',
                'email' => 'kalyan@example.com',
                'phone' => '012445566',
            ],
            'shipping_address' => [
                'province_code' => 'PP',
                'district' => 'Toul Kork',
                'address_line' => 'St 289',
            ],
            'shipping_method' => 'standard',
            'payment_method' => 'cash_on_delivery',
            'items' => [
                [
                    'product_id' => $product->id,
                    'variant_id' => $variant->id,
                    'quantity' => 1,
                ],
            ],
        ])->assertCreated();

        Queue::assertPushed(CallQueuedListener::class, function (CallQueuedListener $job): bool {
            return $job->class === SendOrderTelegramNotification::class;
        });
    }

    public function test_telegram_notification_escapes_html_and_prevents_duplicates(): void
    {
        Http::fake([
            'https://api.telegram.org/*' => Http::response(['ok' => true, 'result' => ['message_id' => 101]], 200),
        ]);

        config()->set('services.telegram.enabled', true);
        config()->set('services.telegram.bot_token', 'bot-secret-token');
        config()->set('services.telegram.chat_id', '-100999888');
        config()->set('services.telegram.api_base', 'https://api.telegram.org');

        $order = Order::query()->create([
            'order_number' => 'VLR-TG-1001',
            'customer_name' => 'Sophea <script>alert(1)</script> & Co.',
            'customer_email' => 'sophea@example.com',
            'customer_phone' => '012333444',
            'status' => 'pending',
            'payment_status' => 'pending',
            'payment_method' => 'cash_on_delivery',
            'currency' => 'USD',
            'subtotal' => 25.00,
            'discount_total' => 0,
            'shipping_total' => 1.50,
            'tax_total' => 0,
            'grand_total' => 26.50,
            'shipping_address' => ['province_name' => 'Phnom Penh'],
            'placed_at' => now(),
        ]);

        $service = app(TelegramNotificationService::class);
        $this->assertTrue($service->sendNewOrderAlert($order));
        // Duplicate send for the same order must be blocked atomically
        $this->assertFalse($service->sendNewOrderAlert($order));

        Http::assertSentCount(1);
        Http::assertSent(function ($request): bool {
            $text = (string) ($request['text'] ?? '');

            return str_contains($request->url(), 'botbot-secret-token/sendMessage')
                && str_contains($text, '&lt;script&gt;alert(1)&lt;/script&gt; &amp; Co.')
                && ! str_contains($text, '<script>')
                && ($request['parse_mode'] ?? '') === 'HTML';
        });

        $this->assertNotNull($order->fresh()->telegram_notified_at);
    }

    public function test_telegram_failure_or_disabled_mode_never_breaks_checkout(): void
    {
        Http::fake([
            'https://api.telegram.org/*' => Http::response(['ok' => false, 'description' => 'Bad Gateway'], 502),
        ]);

        config()->set('services.telegram.enabled', true);
        config()->set('services.telegram.bot_token', 'bot-secret-token');
        config()->set('services.telegram.chat_id', '-100999888');

        [$product, $variant] = $this->createProduct();

        // Sync queue runs listener inline; Telegram 502 must be swallowed cleanly without breaking checkout
        $this->postJson('/api/v1/checkout', [
            'idempotency_key' => 'tg-fail-001',
            'customer' => [
                'name' => 'Rithy Nhem',
                'email' => 'rithy@example.com',
                'phone' => '015777888',
            ],
            'shipping_address' => [
                'province_code' => 'PP',
                'district' => 'Sen Sok',
                'address_line' => 'Street 1986',
            ],
            'shipping_method' => 'standard',
            'payment_method' => 'cash_on_delivery',
            'items' => [
                [
                    'product_id' => $product->id,
                    'variant_id' => $variant->id,
                    'quantity' => 1,
                ],
            ],
        ])->assertCreated();

        // Disabled mode makes zero outbound requests
        Http::fake();
        config()->set('services.telegram.enabled', false);
        $order = Order::query()->firstOrFail();
        $this->assertFalse(app(TelegramNotificationService::class)->sendNewOrderAlert($order));
        Http::assertNothingSent();
    }

    /**
     * @return array{Product, ProductVariant}
     */
    private function createProduct(): array
    {
        $suffix = uniqid();
        $product = Product::query()->create([
            'name' => "Velora Camellia Mask {$suffix}",
            'slug' => "velora-camellia-mask-{$suffix}",
            'sku' => "CAM-PRD-{$suffix}",
            'price' => 24.00,
            'stock_quantity' => 10,
            'track_inventory' => true,
            'is_active' => true,
            'published_at' => now(),
        ]);

        $variant = ProductVariant::query()->create([
            'product_id' => $product->id,
            'sku' => "CAM-{$suffix}",
            'name' => '75ml',
            'price' => 24.00,
            'stock_quantity' => 10,
            'is_active' => true,
            'attribute_data' => ['volume' => '75ml'],
        ]);

        Inventory::query()->create([
            'product_id' => $product->id,
            'product_variant_id' => $variant->id,
            'quantity' => 10,
            'reserved_quantity' => 0,
            'low_stock_threshold' => 2,
            'warehouse' => 'main',
        ]);

        return [$product, $variant];
    }
}
