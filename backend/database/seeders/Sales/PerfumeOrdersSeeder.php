<?php

namespace Database\Seeders\Sales;

use App\Enums\Auth\RoleSlug;
use App\Enums\Order\OrderStatus;
use App\Enums\Order\PaymentMethod;
use App\Enums\Order\PaymentStatus;
use App\Models\Auth\User;
use App\Models\Catalog\Inventory;
use App\Models\Catalog\Product;
use App\Models\Catalog\ProductVariant;
use App\Models\Catalog\StockMovement;
use App\Models\Order\Coupon;
use App\Models\Order\CouponUsage;
use App\Models\Order\Order;
use App\Models\Order\OrderItem;
use App\Models\Order\OrderStatusHistory;
use App\Models\Order\Payment;
use App\Models\Order\PaymentTransaction;
use App\Models\Order\Shipment;
use Carbon\Carbon;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class PerfumeOrdersSeeder extends Seeder
{
    private const ORDER_COUNT = 64;

    public function run(): void
    {
        $products = Product::query()
            ->where('sku', 'like', 'VLR-PRF-%')
            ->where('is_active', true)
            ->with(['variants' => fn ($q) => $q->where('is_active', true)->orderBy('id')])
            ->orderBy('id')
            ->get();

        $customers = User::query()
            ->whereHas('roles', fn ($q) => $q->where('slug', RoleSlug::Customer->value))
            ->with('addresses')
            ->orderBy('id')
            ->get();

        $adminId = User::query()->where('email', 'manager@velorastore.test')->value('id')
            ?? User::query()->where('email', 'admin@velorastore.test')->value('id');

        if ($products->isEmpty() || $customers->isEmpty()) {
            return;
        }

        $coupons = Coupon::query()
            ->whereIn('code', ['WELCOME10', 'PERFUME15', 'SCENT5'])
            ->get()
            ->keyBy('code');

        DB::transaction(function () use ($products, $customers, $adminId, $coupons): void {
            // Remove legacy sample orders from older non-perfume seeders if present.
            Order::query()
                ->where('order_number', 'VELORA-100001')
                ->orWhere('order_number', 'like', 'VELORA-R-%')
                ->forceDelete();

            $paymentMethods = [
                PaymentMethod::Khqr->value,
                PaymentMethod::AbaPayWay->value,
                PaymentMethod::CashOnDelivery->value,
            ];

            $carriers = [
                ['carrier' => 'GrabExpress Phnom Penh', 'service' => 'Same-Day Express', 'cost' => 2.50],
                ['carrier' => 'J&T Express Cambodia', 'service' => 'Standard Nationwide', 'cost' => 2.50],
                ['carrier' => 'Virak Buntham Express', 'service' => 'Provincial Bus Delivery', 'cost' => 4.00],
            ];

            $now = now();

            for ($i = 1; $i <= self::ORDER_COUNT; $i++) {
                $customer = $customers[($i - 1) % $customers->count()];
                $address = $customer->addresses->first();

                // Ensure orders 1..4 are placed today for Today's Sales KPIs, remaining spread over 90 days.
                if ($i <= 4) {
                    $placedAt = $now->copy()->subHours($i * 2)->subMinutes($i * 7);
                } else {
                    $daysAgo = 1 + (($i * 3) % 88);
                    $placedAt = $now->copy()->subDays($daysAgo)->setTime(9 + ($i % 10), ($i * 11) % 60);
                }

                [$status, $paymentStatus, $proofStatus] = $this->resolveOrderState($i);
                $paymentMethod = $paymentMethods[($i - 1) % count($paymentMethods)];
                if ($proofStatus === 'pending_review') {
                    $paymentMethod = $i % 2 === 0 ? PaymentMethod::Khqr->value : PaymentMethod::AbaPayWay->value;
                }

                $lineCount = 1 + ($i % 2);
                $lines = [];
                $usedProductIds = [];

                for ($lineIndex = 0; $lineIndex < $lineCount; $lineIndex++) {
                    $product = $products[($i * 5 + $lineIndex * 7) % $products->count()];
                    if (in_array($product->id, $usedProductIds, true)) {
                        continue;
                    }
                    $usedProductIds[] = $product->id;

                    /** @var ProductVariant|null $variant */
                    $variant = $product->variants->get(($i + $lineIndex) % max(1, $product->variants->count()));
                    $unitPrice = (float) ($variant?->price ?? $product->price);
                    $quantity = ($i % 5 === 0 && $lineIndex === 0) ? 2 : 1;

                    $lines[] = [
                        'product_id' => $product->id,
                        'product_variant_id' => $variant?->id,
                        'product_name' => $product->name,
                        'variant_name' => $variant?->name,
                        'sku' => $variant?->sku ?? $product->sku,
                        'quantity' => $quantity,
                        'unit_price' => number_format($unitPrice, 2, '.', ''),
                        'discount_amount' => '0.00',
                        'total_price' => number_format($unitPrice * $quantity, 2, '.', ''),
                        'options' => $variant?->attribute_data,
                    ];
                }

                $subtotal = round(array_sum(array_map(fn ($line) => (float) $line['total_price'], $lines)), 2);

                $coupon = null;
                $discountTotal = 0.0;
                if ($i % 4 === 0 && $status !== OrderStatus::Cancelled->value) {
                    $candidate = match ($i % 3) {
                        0 => $coupons->get('PERFUME15'),
                        1 => $coupons->get('WELCOME10'),
                        default => $coupons->get('SCENT5'),
                    };
                    if ($candidate && $subtotal >= (float) $candidate->min_order_amount) {
                        $coupon = $candidate;
                        if ($candidate->type === 'percent') {
                            $rawDiscount = round($subtotal * ((float) $candidate->value / 100), 2);
                            $cap = $candidate->max_discount_amount !== null ? (float) $candidate->max_discount_amount : $rawDiscount;
                            $discountTotal = min($rawDiscount, $cap);
                        } else {
                            $discountTotal = min($subtotal, (float) $candidate->value);
                        }
                    }
                }

                $carrierMeta = $carriers[$i % count($carriers)];
                $isPhnomPenh = ($address?->city ?? 'Phnom Penh') === 'Phnom Penh';
                $shippingTotal = $subtotal >= 60.00 ? 0.00 : ($isPhnomPenh ? 2.50 : 4.00);
                $grandTotal = max(0.00, round($subtotal - $discountTotal + $shippingTotal, 2));

                $addressSnapshot = [
                    'full_name' => $address?->full_name ?? $customer->name,
                    'phone' => $address?->phone ?? $customer->phone,
                    'line1' => $address?->line1 ?? 'No. 28, Street 310, BKK1',
                    'city' => $address?->city ?? 'Phnom Penh',
                    'state' => $address?->state ?? 'Chamkarmon',
                    'postal_code' => $address?->postal_code ?? '120102',
                    'country' => 'KH',
                ];

                $orderNumber = sprintf('VLR-ORD-%04d', 1000 + $i);

                $order = Order::query()->updateOrCreate(
                    ['order_number' => $orderNumber],
                    [
                        'user_id' => $customer->id,
                        'coupon_id' => $coupon?->id,
                        'customer_name' => $customer->name,
                        'status' => $status,
                        'payment_status' => $paymentStatus,
                        'payment_method' => $paymentMethod,
                        'currency' => 'USD',
                        'subtotal' => number_format($subtotal, 2, '.', ''),
                        'discount_total' => number_format($discountTotal, 2, '.', ''),
                        'shipping_total' => number_format($shippingTotal, 2, '.', ''),
                        'shipping_method' => $isPhnomPenh ? 'express' : 'standard',
                        'tax_total' => '0.00',
                        'grand_total' => number_format($grandTotal, 2, '.', ''),
                        'customer_email' => $customer->email,
                        'customer_phone' => $customer->phone,
                        'billing_address' => $addressSnapshot,
                        'shipping_address' => $addressSnapshot,
                        'notes' => $i % 5 === 0 ? 'Complimentary gift ribbon & tester blotter requested.' : null,
                        'placed_at' => $placedAt,
                        'stock_restored_at' => $status === OrderStatus::Cancelled->value ? $placedAt->copy()->addHours(2) : null,
                    ]
                );

                $order->items()->delete();
                $order->items()->createMany($lines);

                $this->syncOrderPayment($order, $paymentMethod, $paymentStatus, $proofStatus, $grandTotal, $placedAt, $adminId, $i);
                $this->syncOrderStatusHistory($order, $status, $placedAt, $adminId);
                $this->syncOrderShipment($order, $status, $carrierMeta, $placedAt, $i);

                if ($coupon && $discountTotal > 0) {
                    CouponUsage::query()->updateOrCreate(
                        [
                            'coupon_id' => $coupon->id,
                            'order_id' => $order->id,
                        ],
                        [
                            'user_id' => $customer->id,
                            'customer_email' => $customer->email,
                            'discount_amount' => number_format($discountTotal, 2, '.', ''),
                        ]
                    );
                }

                $this->seedOrderStockMovements($order, $lines, $customer->id);
            }

            $this->recomputeCatalogCounters();
        });
    }

    /**
     * @return array{0: string, 1: string, 2: ?string}
     */
    private function resolveOrderState(int $index): array
    {
        // Today's orders (1..4): mix of paid & pending proof for realistic live alerts.
        if ($index === 1) {
            return [OrderStatus::Confirmed->value, PaymentStatus::Paid->value, 'approved'];
        }
        if ($index === 2) {
            return [OrderStatus::Processing->value, PaymentStatus::Paid->value, null];
        }
        if ($index === 3) {
            return [OrderStatus::Pending->value, PaymentStatus::Pending->value, 'pending_review'];
        }
        if ($index === 4) {
            return [OrderStatus::Pending->value, PaymentStatus::Pending->value, 'pending_review'];
        }

        return match ($index % 15) {
            0 => [OrderStatus::Cancelled->value, PaymentStatus::Failed->value, null],
            3 => [OrderStatus::Pending->value, PaymentStatus::Pending->value, null],
            6 => [OrderStatus::Confirmed->value, PaymentStatus::Paid->value, 'approved'],
            9 => [OrderStatus::Processing->value, PaymentStatus::Paid->value, null],
            12 => [OrderStatus::Shipped->value, PaymentStatus::Paid->value, null],
            default => [OrderStatus::Delivered->value, PaymentStatus::Paid->value, 'approved'],
        };
    }

    private function syncOrderPayment(
        Order $order,
        string $paymentMethod,
        string $paymentStatus,
        ?string $proofStatus,
        float $grandTotal,
        Carbon $placedAt,
        ?int $adminId,
        int $index,
    ): void {
        $isPaid = $paymentStatus === PaymentStatus::Paid->value;
        $receiptPath = $proofStatus !== null ? '/storage/images/activities/activity-11.jpg' : null;

        $payment = Payment::query()->updateOrCreate(
            [
                'order_id' => $order->id,
                'provider' => $paymentMethod,
            ],
            [
                'method' => $paymentMethod,
                'payment_reference' => sprintf('VLR-PAY-%04d', 1000 + $index),
                'status' => $paymentStatus,
                'amount' => number_format($grandTotal, 2, '.', ''),
                'currency' => 'USD',
                'transaction_id' => sprintf('txn_vlr_%04d', 1000 + $index),
                'receipt_path' => $receiptPath,
                'receipt_url' => $receiptPath,
                'receipt_uploaded_at' => $receiptPath ? $placedAt->copy()->addMinutes(8) : null,
                'proof_status' => $proofStatus,
                'verified_by' => $proofStatus === 'approved' ? $adminId : null,
                'verified_at' => $proofStatus === 'approved' ? $placedAt->copy()->addMinutes(20) : null,
                'paid_at' => $isPaid ? $placedAt->copy()->addMinutes(20) : null,
                'expires_at' => $paymentStatus === PaymentStatus::Pending->value ? $placedAt->copy()->addHours(24) : null,
            ]
        );

        PaymentTransaction::query()->updateOrCreate(
            [
                'payment_id' => $payment->id,
                'provider_reference' => sprintf('ref_vlr_%04d', 1000 + $index),
            ],
            [
                'type' => 'charge',
                'status' => $paymentStatus,
                'amount' => number_format($grandTotal, 2, '.', ''),
                'payload' => [
                    'method' => $paymentMethod,
                    'seeded' => true,
                ],
            ]
        );
    }

    private function syncOrderStatusHistory(Order $order, string $finalStatus, Carbon $placedAt, ?int $adminId): void
    {
        $order->statusHistories()->delete();

        $steps = match ($finalStatus) {
            OrderStatus::Pending->value => [
                ['from' => null, 'to' => OrderStatus::Pending->value, 'offset' => 0, 'reason' => 'Order placed by customer'],
            ],
            OrderStatus::Confirmed->value => [
                ['from' => null, 'to' => OrderStatus::Pending->value, 'offset' => 0, 'reason' => 'Order placed by customer'],
                ['from' => OrderStatus::Pending->value, 'to' => OrderStatus::Confirmed->value, 'offset' => 1, 'reason' => 'Payment verified by boutique staff'],
            ],
            OrderStatus::Processing->value => [
                ['from' => null, 'to' => OrderStatus::Pending->value, 'offset' => 0, 'reason' => 'Order placed by customer'],
                ['from' => OrderStatus::Pending->value, 'to' => OrderStatus::Confirmed->value, 'offset' => 1, 'reason' => 'Payment verified'],
                ['from' => OrderStatus::Confirmed->value, 'to' => OrderStatus::Processing->value, 'offset' => 3, 'reason' => 'Wrapping perfume bottle & sample card'],
            ],
            OrderStatus::Shipped->value => [
                ['from' => null, 'to' => OrderStatus::Pending->value, 'offset' => 0, 'reason' => 'Order placed by customer'],
                ['from' => OrderStatus::Pending->value, 'to' => OrderStatus::Confirmed->value, 'offset' => 1, 'reason' => 'Payment verified'],
                ['from' => OrderStatus::Confirmed->value, 'to' => OrderStatus::Processing->value, 'offset' => 2, 'reason' => 'Packed for dispatch'],
                ['from' => OrderStatus::Processing->value, 'to' => OrderStatus::Shipped->value, 'offset' => 6, 'reason' => 'Handed over to courier'],
            ],
            OrderStatus::Delivered->value => [
                ['from' => null, 'to' => OrderStatus::Pending->value, 'offset' => 0, 'reason' => 'Order placed by customer'],
                ['from' => OrderStatus::Pending->value, 'to' => OrderStatus::Confirmed->value, 'offset' => 1, 'reason' => 'Payment verified'],
                ['from' => OrderStatus::Confirmed->value, 'to' => OrderStatus::Processing->value, 'offset' => 2, 'reason' => 'Packed for dispatch'],
                ['from' => OrderStatus::Processing->value, 'to' => OrderStatus::Shipped->value, 'offset' => 5, 'reason' => 'In transit to customer'],
                ['from' => OrderStatus::Shipped->value, 'to' => OrderStatus::Delivered->value, 'offset' => 18, 'reason' => 'Delivered to recipient'],
            ],
            default => [
                ['from' => null, 'to' => OrderStatus::Pending->value, 'offset' => 0, 'reason' => 'Order placed by customer'],
                ['from' => OrderStatus::Pending->value, 'to' => OrderStatus::Cancelled->value, 'offset' => 2, 'reason' => 'Customer requested cancellation'],
            ],
        };

        foreach ($steps as $step) {
            OrderStatusHistory::query()->create([
                'order_id' => $order->id,
                'changed_by' => $step['from'] === null ? $order->user_id : $adminId,
                'from_status' => $step['from'],
                'to_status' => $step['to'],
                'reason' => $step['reason'],
                'created_at' => $placedAt->copy()->addHours($step['offset']),
            ]);
        }
    }

    /**
     * @param  array{carrier: string, service: string, cost: float}  $carrierMeta
     */
    private function syncOrderShipment(Order $order, string $status, array $carrierMeta, Carbon $placedAt, int $index): void
    {
        if (! in_array($status, [OrderStatus::Shipped->value, OrderStatus::Delivered->value], true)) {
            return;
        }

        Shipment::query()->updateOrCreate(
            ['order_id' => $order->id],
            [
                'carrier' => $carrierMeta['carrier'],
                'service' => $carrierMeta['service'],
                'tracking_number' => sprintf('KHVLR%06d', 40000 + $index),
                'status' => $status === OrderStatus::Delivered->value ? 'delivered' : 'in_transit',
                'cost' => number_format($carrierMeta['cost'], 2, '.', ''),
                'shipped_at' => $placedAt->copy()->addHours(6),
                'delivered_at' => $status === OrderStatus::Delivered->value ? $placedAt->copy()->addHours(18) : null,
            ]
        );
    }

    /**
     * @param  list<array<string, mixed>>  $lines
     */
    private function seedOrderStockMovements(Order $order, array $lines, ?int $customerId): void
    {
        if (StockMovement::query()->where('order_id', $order->id)->exists()) {
            return;
        }

        foreach ($lines as $line) {
            $inventory = Inventory::query()
                ->where('product_id', $line['product_id'])
                ->where('product_variant_id', $line['product_variant_id'])
                ->first();

            if (! $inventory) {
                continue;
            }

            $qty = (int) $line['quantity'];
            $after = (int) $inventory->quantity;

            StockMovement::query()->create([
                'inventory_id' => $inventory->id,
                'product_id' => $line['product_id'],
                'product_variant_id' => $line['product_variant_id'],
                'user_id' => $customerId,
                'order_id' => $order->id,
                'type' => 'order_checkout',
                'quantity_before' => $after + $qty,
                'quantity_delta' => -$qty,
                'quantity_after' => $after,
                'reason' => "Order checkout #{$order->order_number}",
            ]);
        }
    }

    private function recomputeCatalogCounters(): void
    {
        $salesByProduct = OrderItem::query()
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->whereNull('orders.deleted_at')
            ->whereNotIn('orders.status', OrderStatus::cancelledValues())
            ->whereNotNull('order_items.product_id')
            ->groupBy('order_items.product_id')
            ->selectRaw('order_items.product_id as product_id, SUM(order_items.quantity) as total_qty')
            ->pluck('total_qty', 'product_id');

        Product::query()->update(['sales_count' => 0]);

        foreach ($salesByProduct as $productId => $qty) {
            Product::query()
                ->where('id', $productId)
                ->update(['sales_count' => (int) $qty]);
        }

        $usageCounts = CouponUsage::query()
            ->groupBy('coupon_id')
            ->selectRaw('coupon_id, COUNT(*) as total_uses')
            ->pluck('total_uses', 'coupon_id');

        Coupon::query()->update(['usage_count' => 0]);

        foreach ($usageCounts as $couponId => $uses) {
            Coupon::query()
                ->where('id', $couponId)
                ->update(['usage_count' => (int) $uses]);
        }
    }
}
