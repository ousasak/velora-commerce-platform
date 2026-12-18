<?php

namespace Tests\Feature\Api\V1\Storefront;

use App\Enums\Order\OrderStatus;
use App\Enums\Order\PaymentMethod;
use App\Enums\Order\PaymentStatus;
use App\Models\Auth\Role;
use App\Models\Auth\User;
use App\Models\Catalog\Inventory;
use App\Models\Catalog\Product;
use App\Models\Catalog\ProductVariant;
use App\Models\Order\Order;
use App\Models\Order\Payment;
use App\Models\Site\Setting;
use Database\Seeders\Core\RolePermissionSeeder;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PaymentWorkflowTest extends TestCase
{
    use DatabaseMigrations;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
        $this->seed(RolePermissionSeeder::class);
        config()->set('services.telegram.enabled', false);
    }

    public function test_cod_checkout_and_admin_collect_flow_updates_payment_order_and_audit_log(): void
    {
        [$product, $variant] = $this->createProductWithVariant(price: 25.00, stock: 5);

        $checkout = $this->postJson('/api/v1/checkout', [
            'idempotency_key' => 'p3-cod-001',
            'customer' => [
                'name' => 'Dara Sok',
                'email' => 'dara@example.com',
                'phone' => '012999888',
            ],
            'shipping_address' => [
                'province_code' => 'PP',
                'district' => 'Daun Penh',
                'address_line' => 'Street 19',
            ],
            'shipping_method' => 'standard',
            'payment_method' => PaymentMethod::CashOnDelivery->value,
            'items' => [
                [
                    'product_id' => $product->id,
                    'variant_id' => $variant->id,
                    'quantity' => 2,
                ],
            ],
        ])->assertCreated();

        $orderNumber = (string) $checkout->json('data.order.order_number');
        $guestToken = (string) $checkout->json('data.guest_access_token');

        $checkout
            ->assertJsonPath('data.order.payment_method', 'cash_on_delivery')
            ->assertJsonPath('data.order.payment_status', PaymentStatus::Pending->value);

        $this->getJson("/api/v1/orders/{$orderNumber}/payment?token={$guestToken}")
            ->assertOk()
            ->assertJsonPath('data.payment.method', 'cash_on_delivery')
            ->assertJsonPath('data.payment.status', 'pending');

        $customer = $this->createUserWithRole('customer');
        $staff = $this->createUserWithRole('staff');
        $admin = $this->createUserWithRole('admin');

        // Customer and view-only staff cannot collect COD payments
        $this->actingAs($customer, 'api')
            ->postJson("/api/v1/admin/orders/{$orderNumber}/payment/collect")
            ->assertForbidden();

        $this->actingAs($staff, 'api')
            ->postJson("/api/v1/admin/orders/{$orderNumber}/payment/collect")
            ->assertForbidden();

        // Admin can mark COD as collected
        $this->actingAs($admin, 'api')
            ->postJson("/api/v1/admin/orders/{$orderNumber}/payment/collect", [
                'note' => 'Collected cash at Phnom Penh delivery',
            ])
            ->assertOk()
            ->assertJsonPath('data.payment.status', PaymentStatus::Paid->value)
            ->assertJsonPath('data.order.payment_status', PaymentStatus::Paid->value);

        $this->assertDatabaseHas('payment_transactions', [
            'type' => 'cod_collect',
            'status' => 'paid',
        ]);

        $this->assertDatabaseHas('admin_activity_logs', [
            'user_id' => $admin->id,
            'action' => 'payment.cod_collected',
        ]);
    }

    public function test_khqr_checkout_fails_safely_when_unconfigured_and_verifies_when_configured(): void
    {
        [$product, $variant, $inventory] = $this->createProductWithVariant(price: 30.00, stock: 5);

        // Unconfigured KHQR must reject checkout cleanly without deducting stock
        config()->set('services.bakong.enabled', false);
        $this->postJson('/api/v1/checkout', $this->checkoutPayload($product->id, $variant->id, 'khqr', 'p3-khqr-unconf'))
            ->assertStatus(422)
            ->assertJsonValidationErrors(['payment_method']);

        $this->assertSame(5, $inventory->fresh()->quantity);

        // Configure Bakong KHQR
        config()->set('services.bakong.enabled', true);
        config()->set('services.bakong.base_url', 'https://api-bakong.example.test');
        config()->set('services.bakong.token', 'test-bakong-token');
        config()->set('services.bakong.account_id', 'velora@aba');
        config()->set('services.bakong.merchant_name', 'Velora Store');
        config()->set('services.bakong.merchant_city', 'PHNOM PENH');
        config()->set('services.bakong.currency', 'USD');

        Setting::query()->updateOrCreate(
            ['key' => 'footer.payment_methods'],
            [
                'group' => 'footer',
                'type' => 'json',
                'is_public' => true,
                'value' => json_encode(['cash_on_delivery' => true, 'khqr' => true, 'aba_payway' => false]),
            ]
        );
        Cache::flush();

        $this->getJson('/api/v1/checkout/options')
            ->assertOk()
            ->assertJsonFragment([
                'method' => 'khqr',
                'available' => true,
            ]);

        $created = $this->postJson(
            '/api/v1/checkout',
            $this->checkoutPayload($product->id, $variant->id, 'khqr', 'p3-khqr-001')
        )->assertCreated();

        $orderNumber = (string) $created->json('data.order.order_number');
        $guestToken = (string) $created->json('data.guest_access_token');
        $qrPayload = (string) $created->json('data.order.payments.0.qr_payload');
        $orderTotal = (float) $created->json('data.order.grand_total');

        $this->assertStringStartsWith('000201', $qrPayload);
        $this->assertMatchesRegularExpression('/6304[0-9A-F]{4}$/', $qrPayload);

        // First response: mismatched payment amount must NOT mark order as paid
        // Second response (after re-init): exact matching transaction marks order paid
        Http::fake([
            'https://api-bakong.example.test/v1/check_transaction_by_md5' => Http::sequence()
                ->push([
                    'responseCode' => 0,
                    'data' => [
                        'hash' => 'bakong-tx-underpaid',
                        'toAccountId' => 'velora@aba',
                        'currency' => 'USD',
                        'amount' => 1.00,
                    ],
                ], 200)
                ->push([
                    'responseCode' => 0,
                    'data' => [
                        'hash' => 'bakong-tx-999001',
                        'toAccountId' => 'velora@aba',
                        'currency' => 'USD',
                        'amount' => $orderTotal,
                    ],
                ], 200),
        ]);

        $this->postJson("/api/v1/orders/{$orderNumber}/payment/verify?token={$guestToken}")
            ->assertOk()
            ->assertJsonPath('data.verified', false)
            ->assertJsonPath('data.status', 'failed')
            ->assertJsonPath('data.order.payment_status', PaymentStatus::Failed->value);

        // Re-initialize failed KHQR attempt so customer can retry with exact amount
        $this->postJson("/api/v1/orders/{$orderNumber}/payment/initialize?token={$guestToken}")
            ->assertOk()
            ->assertJsonPath('data.payment.status', PaymentStatus::Pending->value);

        $this->postJson("/api/v1/orders/{$orderNumber}/payment/verify?token={$guestToken}")
            ->assertOk()
            ->assertJsonPath('data.verified', true)
            ->assertJsonPath('data.status', 'paid')
            ->assertJsonPath('data.payment.transaction_id', 'bakong-tx-999001')
            ->assertJsonPath('data.order.payment_status', PaymentStatus::Paid->value)
            ->assertJsonPath('data.order.status', OrderStatus::Confirmed->value);
    }

    public function test_aba_payway_checkout_signature_callback_and_server_verification_flow(): void
    {
        [$product, $variant] = $this->createProductWithVariant(price: 60.00, stock: 5);

        config()->set('services.aba_payway.enabled', true);
        config()->set('services.aba_payway.api_url', 'https://checkout-sandbox.payway.example.test');
        config()->set('services.aba_payway.merchant_id', 'veloratest');
        config()->set('services.aba_payway.api_key', 'super-secret-aba-key');

        Setting::query()->updateOrCreate(
            ['key' => 'footer.payment_methods'],
            [
                'group' => 'footer',
                'type' => 'json',
                'is_public' => true,
                'value' => json_encode(['cash_on_delivery' => true, 'khqr' => false, 'aba_payway' => true]),
            ]
        );
        Cache::flush();

        $created = $this->postJson(
            '/api/v1/checkout',
            $this->checkoutPayload($product->id, $variant->id, 'aba_payway', 'p3-aba-001')
        )->assertCreated();

        $orderNumber = (string) $created->json('data.order.order_number');
        $guestToken = (string) $created->json('data.guest_access_token');
        $tranId = (string) $created->json('data.order.payments.0.payment_reference');

        $paymentView = $this->getJson("/api/v1/orders/{$orderNumber}/payment?token={$guestToken}")
            ->assertOk();

        $endpoint = (string) $paymentView->json('data.aba_checkout.endpoint');
        $fields = (array) $paymentView->json('data.aba_checkout.fields');

        $this->assertSame('https://checkout-sandbox.payway.example.test/api/payment-gateway/v1/payments/purchase', $endpoint);
        $this->assertSame($tranId, $fields['tran_id'] ?? null);
        $this->assertNotEmpty($fields['hash'] ?? null);

        // Tampered callback signature must fail with 403
        $this->postJson('/api/v1/payments/aba-payway/callback', [
            'tran_id' => $tranId,
            'status' => '0',
            'hash' => 'invalid-signature',
        ])->assertForbidden();

        // Valid signed callback triggers independent /check-transaction-2 inquiry
        $validSig = base64_encode(hash_hmac('sha512', $tranId.'0', 'super-secret-aba-key', true));
        $order = Order::query()->where('order_number', $orderNumber)->firstOrFail();

        Http::fake([
            'https://checkout-sandbox.payway.example.test/api/payment-gateway/v1/payments/check-transaction-2' => Http::response([
                'status' => ['code' => '00', 'message' => 'Success'],
                'data' => [
                    'payment_status' => 'APPROVED',
                    'payment_status_code' => 0,
                    'total_amount' => (float) $order->grand_total,
                    'payment_currency' => 'USD',
                    'apv' => 'ABA-APV-778899',
                ],
            ], 200),
        ]);

        $this->postJson('/api/v1/payments/aba-payway/callback', [
            'tran_id' => $tranId,
            'status' => '0',
            'hash' => $validSig,
        ])
            ->assertOk()
            ->assertJsonPath('data.verified', true)
            ->assertJsonPath('data.status', 'paid');

        $this->assertDatabaseHas('payments', [
            'order_id' => $order->id,
            'status' => 'paid',
            'transaction_id' => 'ABA-APV-778899',
        ]);
    }

    public function test_receipt_upload_validation_private_storage_and_admin_verify_reject_permissions(): void
    {
        Storage::fake('local');
        config()->set('services.bakong.enabled', true);
        config()->set('services.bakong.token', 'test-bakong-token');
        config()->set('services.bakong.account_id', 'velora@aba');
        Setting::query()->updateOrCreate(
            ['key' => 'footer.payment_methods'],
            [
                'group' => 'footer',
                'type' => 'json',
                'is_public' => true,
                'value' => json_encode(['cash_on_delivery' => true, 'khqr' => true]),
            ]
        );
        Cache::flush();

        [$product, $variant] = $this->createProductWithVariant(price: 28.00, stock: 5);

        $created = $this->postJson(
            '/api/v1/checkout',
            $this->checkoutPayload($product->id, $variant->id, 'khqr', 'p3-proof-001')
        )->assertCreated();

        $orderNumber = (string) $created->json('data.order.order_number');
        $guestToken = (string) $created->json('data.guest_access_token');

        // Unauthorized customer without guest token cannot upload proof
        $this->postJson("/api/v1/orders/{$orderNumber}/payment-proof", [
            'receipt' => UploadedFile::fake()->image('slip.png'),
        ])->assertNotFound();

        // Invalid MIME rejected
        $this->postJson("/api/v1/orders/{$orderNumber}/payment-proof?token={$guestToken}", [
            'receipt' => UploadedFile::fake()->create('note.txt', 10, 'text/plain'),
        ])->assertStatus(422);

        // Valid PNG receipt uploads to private disk and NEVER marks payment paid automatically
        $proofResponse = $this->postJson("/api/v1/orders/{$orderNumber}/payment-proof?token={$guestToken}", [
            'receipt' => UploadedFile::fake()->image('bakong-slip.png', 400, 600),
            'reference_note' => 'ABA Ref 554433',
        ])->assertCreated();

        $proofResponse
            ->assertJsonPath('data.payment.has_receipt', true)
            ->assertJsonPath('data.payment.proof_status', 'pending_review')
            ->assertJsonPath('data.payment.status', 'pending');

        $payment = Payment::query()->whereHas('order', fn ($q) => $q->where('order_number', $orderNumber))->firstOrFail();
        $this->assertNotNull($payment->receipt_path);
        Storage::disk('local')->assertExists($payment->receipt_path);
        $this->assertSame(PaymentStatus::Pending->value, $payment->status);

        $staff = $this->createUserWithRole('staff');
        $admin = $this->createUserWithRole('admin');

        // Staff (payments.view only) can inspect payment and view receipt, but cannot verify/reject
        $this->actingAs($staff, 'api')
            ->getJson("/api/v1/admin/orders/{$orderNumber}/payment")
            ->assertOk()
            ->assertJsonPath('data.payment.proof_status', 'pending_review');

        $this->actingAs($staff, 'api')
            ->get("/api/v1/admin/orders/{$orderNumber}/payment/receipt")
            ->assertOk();

        $this->actingAs($staff, 'api')
            ->postJson("/api/v1/admin/orders/{$orderNumber}/payment/verify")
            ->assertForbidden();

        $this->actingAs($staff, 'api')
            ->postJson("/api/v1/admin/orders/{$orderNumber}/payment/reject", ['reason' => 'Blurry'])
            ->assertForbidden();

        // Admin rejects first blurry receipt
        $this->actingAs($admin, 'api')
            ->postJson("/api/v1/admin/orders/{$orderNumber}/payment/reject", [
                'reason' => 'Reference number cropped',
            ])
            ->assertOk()
            ->assertJsonPath('data.payment.proof_status', 'rejected')
            ->assertJsonPath('data.payment.rejection_reason', 'Reference number cropped')
            ->assertJsonPath('data.payment.status', 'pending');

        // Admin manually verifies after confirmation
        $this->actingAs($admin, 'api')
            ->postJson("/api/v1/admin/orders/{$orderNumber}/payment/verify", [
                'transaction_id' => 'MANUAL-ABA-8899',
                'note' => 'Confirmed in ABA Business portal',
            ])
            ->assertOk()
            ->assertJsonPath('data.payment.status', 'paid')
            ->assertJsonPath('data.payment.proof_status', 'approved')
            ->assertJsonPath('data.order.payment_status', 'paid')
            ->assertJsonPath('data.order.status', 'confirmed');

        $this->assertDatabaseHas('admin_activity_logs', [
            'user_id' => $admin->id,
            'action' => 'payment.proof_rejected',
        ]);
        $this->assertDatabaseHas('admin_activity_logs', [
            'user_id' => $admin->id,
            'action' => 'payment.verified',
        ]);
    }

    /**
     * @return array{Product, ProductVariant, Inventory}
     */
    private function createProductWithVariant(float $price, int $stock): array
    {
        $suffix = uniqid();
        $product = Product::query()->create([
            'name' => "Velora Rosewater Serum {$suffix}",
            'slug' => "velora-rosewater-serum-{$suffix}",
            'sku' => "VLR-PRD-{$suffix}",
            'price' => $price,
            'stock_quantity' => $stock,
            'track_inventory' => true,
            'is_active' => true,
            'published_at' => now(),
        ]);

        $variant = ProductVariant::query()->create([
            'product_id' => $product->id,
            'sku' => "VLR-{$suffix}",
            'name' => '50ml',
            'price' => $price,
            'stock_quantity' => $stock,
            'is_active' => true,
            'attribute_data' => ['volume' => '50ml'],
        ]);

        $inventory = Inventory::query()->create([
            'product_id' => $product->id,
            'product_variant_id' => $variant->id,
            'quantity' => $stock,
            'reserved_quantity' => 0,
            'low_stock_threshold' => 2,
            'warehouse' => 'main',
        ]);

        return [$product, $variant, $inventory];
    }

    /**
     * @return array<string, mixed>
     */
    private function checkoutPayload(int $productId, int $variantId, string $paymentMethod, string $key): array
    {
        return [
            'idempotency_key' => $key,
            'customer' => [
                'name' => 'Bopha Meas',
                'email' => 'bopha@example.com',
                'phone' => '092888777',
            ],
            'shipping_address' => [
                'province_code' => 'PP',
                'district' => 'Chamkar Mon',
                'address_line' => 'House 42, St 310',
            ],
            'shipping_method' => 'standard',
            'payment_method' => $paymentMethod,
            'items' => [
                [
                    'product_id' => $productId,
                    'variant_id' => $variantId,
                    'quantity' => 1,
                ],
            ],
        ];
    }

    private function createUserWithRole(string $roleSlug): User
    {
        $role = Role::query()->where('slug', $roleSlug)->firstOrFail();
        $user = User::factory()->create(['is_active' => true]);
        $user->roles()->attach($role);

        return $user;
    }
}
