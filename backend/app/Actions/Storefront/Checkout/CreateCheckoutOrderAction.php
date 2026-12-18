<?php

namespace App\Actions\Storefront\Checkout;

use App\Enums\Order\OrderStatus;
use App\Enums\Order\PaymentMethod;
use App\Enums\Order\PaymentStatus;
use App\Events\OrderPlaced;
use App\Models\Auth\User;
use App\Models\Catalog\Inventory;
use App\Models\Catalog\Product;
use App\Models\Catalog\ProductVariant;
use App\Models\Catalog\StockMovement;
use App\Models\Order\CouponUsage;
use App\Models\Order\Order;
use App\Models\Order\OrderItem;
use App\Models\Order\Payment;
use App\Models\Order\PaymentTransaction;
use App\Models\Order\Shipment;
use App\Services\Order\CouponService;
use App\Services\Order\ShippingCalculator;
use App\Services\Payment\KhqrService;
use App\Services\Payment\PaymentGatewayManager;
use App\Support\CatalogCache;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Atomically validates stock with row-level locks, computes authoritative totals,
 * creates the order/items/payment/shipment records, and decrements inventory.
 */
class CreateCheckoutOrderAction
{
    public function __construct(
        private readonly CouponService $couponService,
        private readonly ShippingCalculator $shippingCalculator,
        private readonly PaymentGatewayManager $paymentGatewayManager,
        private readonly KhqrService $khqrService,
    ) {}

    /**
     * @param  array<string, mixed>  $payload
     * @return array{order: Order, guest_access_token: ?string, deduplicated: bool}
     */
    public function execute(array $payload, ?User $user = null): array
    {
        $shippingConfig = $this->shippingCalculator->config();
        if ($user === null && ! $shippingConfig['guest_checkout']) {
            throw ValidationException::withMessages([
                'customer' => ['Guest checkout is currently disabled. Please sign in to place your order.'],
            ]);
        }

        $rawPaymentMethod = (string) ($payload['payment_method'] ?? PaymentMethod::CashOnDelivery->value);
        $paymentMethod = PaymentMethod::tryFrom(strtolower(trim($rawPaymentMethod)));
        if ($paymentMethod === null) {
            throw ValidationException::withMessages([
                'payment_method' => ['Selected payment method is invalid.'],
            ]);
        }
        $this->paymentGatewayManager->assertMethodAvailableForCheckout($paymentMethod);

        $customerInput = is_array($payload['customer'] ?? null) ? $payload['customer'] : [];
        $customerName = trim((string) ($customerInput['name'] ?? $user?->name ?? ''));
        $customerEmail = trim((string) ($customerInput['email'] ?? $user?->email ?? ''));
        $customerPhone = trim((string) ($customerInput['phone'] ?? $user?->phone ?? ''));

        if ($customerName === '') {
            throw ValidationException::withMessages(['customer.name' => ['Customer name is required.']]);
        }
        if ($customerEmail === '') {
            throw ValidationException::withMessages(['customer.email' => ['Customer email is required.']]);
        }
        if ($customerPhone === '') {
            throw ValidationException::withMessages(['customer.phone' => ['Customer phone number is required.']]);
        }

        $rawItems = is_array($payload['items'] ?? null) ? $payload['items'] : [];
        $normalizedItems = $this->normalizeItems($rawItems);
        if ($normalizedItems === []) {
            throw ValidationException::withMessages(['items' => ['At least one valid item is required.']]);
        }

        $shippingInput = is_array($payload['shipping_address'] ?? null) ? $payload['shipping_address'] : [];
        $provinceCode = strtoupper(trim((string) ($shippingInput['province_code'] ?? '')));
        $shippingMethod = strtolower(trim((string) ($payload['shipping_method'] ?? 'standard')));
        if ($shippingMethod === '') {
            $shippingMethod = 'standard';
        }
        $couponCode = isset($payload['coupon_code']) ? trim((string) $payload['coupon_code']) : '';
        $idempotencyKey = isset($payload['idempotency_key']) ? trim((string) $payload['idempotency_key']) : '';
        $idempotencyKey = $idempotencyKey !== '' ? $idempotencyKey : null;

        $result = DB::transaction(function () use (
            $user,
            $paymentMethod,
            $customerName,
            $customerEmail,
            $customerPhone,
            $normalizedItems,
            $shippingInput,
            $provinceCode,
            $shippingMethod,
            $couponCode,
            $idempotencyKey,
            $shippingConfig
        ): array {
            if ($idempotencyKey !== null) {
                $existingOrder = Order::query()
                    ->where('idempotency_key', $idempotencyKey)
                    ->lockForUpdate()
                    ->first();

                if ($existingOrder) {
                    $sameOwner = $user !== null
                        ? (int) $existingOrder->user_id === (int) $user->id
                        : ($existingOrder->user_id === null && strcasecmp((string) $existingOrder->customer_email, $customerEmail) === 0);

                    if (! $sameOwner) {
                        throw ValidationException::withMessages([
                            'idempotency_key' => ['Invalid checkout idempotency key.'],
                        ]);
                    }

                    $existingOrder->load(['items', 'payments.transactions', 'shipments', 'coupon']);

                    return [
                        'order' => $existingOrder,
                        'guest_access_token' => $existingOrder->guest_access_token,
                        'deduplicated' => true,
                    ];
                }
            }

            // Lock products, variants, and inventories in deterministic ID order to avoid deadlocks.
            $productIds = array_values(array_unique(array_column($normalizedItems, 'product_id')));
            sort($productIds);

            $variantIds = array_values(array_unique(array_filter(
                array_column($normalizedItems, 'variant_id'),
                fn (?int $id): bool => $id !== null
            )));
            sort($variantIds);

            $products = Product::query()
                ->whereIn('id', $productIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $variants = $variantIds !== []
                ? ProductVariant::query()
                    ->whereIn('id', $variantIds)
                    ->orderBy('id')
                    ->lockForUpdate()
                    ->get()
                    ->keyBy('id')
                : collect();

            $inventories = Inventory::query()
                ->whereIn('product_id', $productIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            $activeVariantExistsByProduct = ProductVariant::query()
                ->whereIn('product_id', $productIds)
                ->where('is_active', true)
                ->select('product_id')
                ->distinct()
                ->pluck('product_id')
                ->flip()
                ->all();

            $lineSnapshots = [];
            $subtotal = 0.0;

            foreach ($normalizedItems as $entry) {
                $errorPrefix = 'items.'.$entry['index'];
                /** @var ?Product $product */
                $product = $products->get($entry['product_id']);

                if (! $product || ! $product->is_active) {
                    throw ValidationException::withMessages([
                        "{$errorPrefix}.product_id" => ['Selected product is unavailable.'],
                    ]);
                }

                $variant = null;
                if ($entry['variant_id'] !== null) {
                    /** @var ?ProductVariant $variant */
                    $variant = $variants->get($entry['variant_id']);
                    if (! $variant || (int) $variant->product_id !== (int) $product->id || ! $variant->is_active) {
                        throw ValidationException::withMessages([
                            "{$errorPrefix}.variant_id" => ['Selected product variant is unavailable.'],
                        ]);
                    }
                } elseif (isset($activeVariantExistsByProduct[$product->id])) {
                    throw ValidationException::withMessages([
                        "{$errorPrefix}.variant_id" => ['Please select a variant for this product.'],
                    ]);
                }

                $inventoryRow = $this->findLockedInventory($inventories, (int) $product->id, $variant?->id);
                $availableStock = $inventoryRow
                    ? $inventoryRow->availableQuantity()
                    : max(0, (int) ($variant ? $variant->stock_quantity : $product->stock_quantity));

                if ($product->track_inventory && $availableStock < $entry['quantity']) {
                    throw ValidationException::withMessages([
                        "{$errorPrefix}.quantity" => [
                            $availableStock <= 0
                                ? sprintf('%s is out of stock.', $variant ? "{$product->name} ({$variant->name})" : $product->name)
                                : sprintf('Only %d units are available.', $availableStock),
                        ],
                    ]);
                }

                $unitPrice = round((float) ($variant && $variant->price !== null ? $variant->price : $product->price), 2);
                $lineTotal = round($unitPrice * $entry['quantity'], 2);
                $subtotal = round($subtotal + $lineTotal, 2);

                $lineSnapshots[] = [
                    'product' => $product,
                    'variant' => $variant,
                    'inventory' => $inventoryRow,
                    'quantity' => $entry['quantity'],
                    'unit_price' => $unitPrice,
                    'total_price' => $lineTotal,
                ];
            }

            $coupon = null;
            $discountTotal = 0.0;
            if ($couponCode !== '') {
                $couponResult = $this->couponService->evaluate(
                    $couponCode,
                    $subtotal,
                    $user?->id,
                    $customerEmail,
                    lock: true,
                    errorField: 'coupon_code',
                );
                $coupon = $couponResult['coupon'];
                $discountTotal = $couponResult['discount_amount'];
            }

            $discountedSubtotal = max(0.0, round($subtotal - $discountTotal, 2));
            $shipping = $this->shippingCalculator->calculate($provinceCode, $shippingMethod, $discountedSubtotal);
            $shippingTotal = $shipping['fee_usd'];
            $taxRate = $shippingConfig['tax_rate'];
            $taxTotal = $taxRate > 0 ? round($discountedSubtotal * ($taxRate / 100), 2) : 0.0;
            $grandTotal = round(max(0.0, $discountedSubtotal + $shippingTotal + $taxTotal), 2);

            $shippingAddressSnapshot = [
                'full_name' => $customerName,
                'phone' => $customerPhone,
                'province_code' => $shipping['province_code'],
                'province_name' => $shipping['province_name'],
                'province_name_km' => $shipping['province_name_km'],
                'district' => trim((string) ($shippingInput['district'] ?? '')),
                'commune' => $this->nullableTrim($shippingInput['commune'] ?? null),
                'village' => $this->nullableTrim($shippingInput['village'] ?? null),
                'address_line' => trim((string) ($shippingInput['address_line'] ?? '')),
                'delivery_note' => $this->nullableTrim($shippingInput['delivery_note'] ?? null),
                'country' => 'KH',
            ];

            $guestToken = $user === null ? bin2hex(random_bytes(24)) : null;
            $orderNumber = $this->generateUniqueOrderNumber();

            $initialOrderStatus = OrderStatus::Pending->value;

            $order = Order::query()->create([
                'order_number' => $orderNumber,
                'user_id' => $user?->id,
                'coupon_id' => $coupon?->id,
                'customer_name' => $customerName,
                'status' => $initialOrderStatus,
                'payment_status' => PaymentStatus::Pending->value,
                'payment_method' => $paymentMethod->value,
                'currency' => 'USD',
                'subtotal' => number_format($subtotal, 2, '.', ''),
                'discount_total' => number_format($discountTotal, 2, '.', ''),
                'shipping_total' => number_format($shippingTotal, 2, '.', ''),
                'shipping_method' => $shipping['method'],
                'tax_total' => number_format($taxTotal, 2, '.', ''),
                'grand_total' => number_format($grandTotal, 2, '.', ''),
                'customer_email' => $customerEmail,
                'customer_phone' => $customerPhone,
                'billing_address' => $shippingAddressSnapshot,
                'shipping_address' => $shippingAddressSnapshot,
                'notes' => $shippingAddressSnapshot['delivery_note'],
                'guest_access_token' => $guestToken,
                'idempotency_key' => $idempotencyKey,
                'placed_at' => now(),
            ]);

            $touchedProductIds = [];
            foreach ($lineSnapshots as $line) {
                /** @var Product $product */
                $product = $line['product'];
                /** @var ?ProductVariant $variant */
                $variant = $line['variant'];
                /** @var ?Inventory $inventoryRow */
                $inventoryRow = $line['inventory'];
                $qty = $line['quantity'];

                OrderItem::query()->create([
                    'order_id' => $order->id,
                    'product_id' => $product->id,
                    'product_variant_id' => $variant?->id,
                    'product_name' => $product->name,
                    'variant_name' => $variant?->name,
                    'sku' => $variant ? $variant->sku : $product->sku,
                    'quantity' => $qty,
                    'unit_price' => number_format($line['unit_price'], 2, '.', ''),
                    'discount_amount' => '0.00',
                    'total_price' => number_format($line['total_price'], 2, '.', ''),
                    'options' => $variant ? [
                        'variant_name' => $variant->name,
                        'attribute_data' => $variant->attribute_data,
                    ] : null,
                ]);

                if ($product->track_inventory) {
                    if ($inventoryRow) {
                        $beforeStock = (int) $inventoryRow->quantity;
                        $afterStock = max(0, $beforeStock - $qty);
                        $inventoryRow->update([
                            'quantity' => $afterStock,
                        ]);

                        StockMovement::query()->create([
                            'inventory_id' => $inventoryRow->id,
                            'product_id' => $product->id,
                            'product_variant_id' => $variant?->id,
                            'user_id' => $user?->id,
                            'order_id' => $order->id,
                            'type' => 'order_checkout',
                            'quantity_before' => $beforeStock,
                            'quantity_delta' => -$qty,
                            'quantity_after' => $afterStock,
                            'reason' => "Order checkout #{$order->order_number}",
                        ]);
                    }

                    if ($variant) {
                        $newVariantStock = $inventoryRow
                            ? $inventoryRow->availableQuantity()
                            : max(0, (int) $variant->stock_quantity - $qty);
                        $variant->update(['stock_quantity' => $newVariantStock]);
                        $touchedProductIds[$product->id] = $product;
                    } else {
                        $newProductStock = $inventoryRow
                            ? $inventoryRow->availableQuantity()
                            : max(0, (int) $product->stock_quantity - $qty);
                        $product->update(['stock_quantity' => $newProductStock]);
                    }
                }

                $product->increment('sales_count', $qty);
            }

            foreach ($touchedProductIds as $product) {
                $totalRemaining = (int) ProductVariant::query()
                    ->where('product_id', $product->id)
                    ->where('is_active', true)
                    ->sum('stock_quantity');
                $product->update(['stock_quantity' => max(0, $totalRemaining)]);
            }

            $paymentReference = $this->generatePaymentReference($paymentMethod);
            $paymentAttributes = [
                'order_id' => $order->id,
                'provider' => $paymentMethod->provider(),
                'method' => $paymentMethod->value,
                'payment_reference' => $paymentReference,
                'status' => PaymentStatus::Pending->value,
                'amount' => number_format($grandTotal, 2, '.', ''),
                'currency' => 'USD',
                'meta' => [
                    'phase' => 'phase_3_payment_initialized',
                ],
            ];

            if ($paymentMethod === PaymentMethod::Khqr) {
                $qr = $this->khqrService->generateQrForOrder($order, $paymentReference);
                $paymentAttributes['qr_payload'] = $qr['qr_payload'];
                $paymentAttributes['qr_md5'] = $qr['qr_md5'];
                $paymentAttributes['expires_at'] = $qr['expires_at'];
                $paymentAttributes['meta'] = [
                    'qr_currency' => $qr['currency'],
                    'qr_amount' => $qr['amount'],
                ];
            }

            $payment = Payment::query()->create($paymentAttributes);

            PaymentTransaction::query()->create([
                'payment_id' => $payment->id,
                'type' => 'initialize',
                'status' => PaymentStatus::Pending->value,
                'amount' => number_format($grandTotal, 2, '.', ''),
                'provider_reference' => $paymentReference,
                'payload' => [
                    'method' => $paymentMethod->value,
                    'provider' => $paymentMethod->provider(),
                ],
            ]);

            Shipment::query()->create([
                'order_id' => $order->id,
                'carrier' => 'velora-delivery',
                'service' => $shipping['method'],
                'status' => 'pending',
                'cost' => number_format($shippingTotal, 2, '.', ''),
                'meta' => [
                    'province_code' => $shipping['province_code'],
                    'province_name' => $shipping['province_name'],
                    'free_shipping' => $shipping['free_shipping'],
                ],
            ]);

            if ($coupon) {
                CouponUsage::query()->create([
                    'coupon_id' => $coupon->id,
                    'user_id' => $user?->id,
                    'customer_email' => $customerEmail,
                    'order_id' => $order->id,
                    'discount_amount' => number_format($discountTotal, 2, '.', ''),
                ]);
                $coupon->increment('usage_count');
            }

            $order->load(['items', 'payments.transactions', 'shipments', 'coupon']);

            return [
                'order' => $order,
                'guest_access_token' => $guestToken,
                'deduplicated' => false,
            ];
        });

        if (! $result['deduplicated']) {
            CatalogCache::bust();
            OrderPlaced::dispatch($result['order']);
        }

        return $result;
    }

    private function generatePaymentReference(PaymentMethod $method): string
    {
        $prefix = match ($method) {
            PaymentMethod::CashOnDelivery => 'COD',
            PaymentMethod::Khqr => 'KHQR',
            PaymentMethod::AbaPayWay => 'ABA',
        };

        return $prefix.now()->format('YmdHis').strtoupper(Str::random(4));
    }

    /**
     * Merge duplicate (product_id, variant_id) entries safely while tracking first index.
     *
     * @param  array<int, mixed>  $rawItems
     * @return list<array{index: int, product_id: int, variant_id: ?int, quantity: int}>
     */
    private function normalizeItems(array $rawItems): array
    {
        $merged = [];

        foreach ($rawItems as $index => $item) {
            if (! is_array($item)) {
                continue;
            }
            $productId = (int) ($item['product_id'] ?? 0);
            $variantId = isset($item['variant_id']) && $item['variant_id'] !== null && $item['variant_id'] !== ''
                ? (int) $item['variant_id']
                : null;
            $quantity = (int) ($item['quantity'] ?? 0);

            if ($productId <= 0 || $quantity <= 0) {
                continue;
            }

            $key = $productId.':'.($variantId ?? 'base');
            if (! isset($merged[$key])) {
                $merged[$key] = [
                    'index' => (int) $index,
                    'product_id' => $productId,
                    'variant_id' => $variantId,
                    'quantity' => $quantity,
                ];
            } else {
                $merged[$key]['quantity'] += $quantity;
            }
        }

        return array_values($merged);
    }

    /**
     * @param  Collection<int, Inventory>  $inventories
     */
    private function findLockedInventory($inventories, int $productId, ?int $variantId): ?Inventory
    {
        if ($variantId !== null) {
            return $inventories->first(
                fn (Inventory $inv): bool => (int) $inv->product_id === $productId
                    && (int) $inv->product_variant_id === $variantId
            );
        }

        return $inventories->first(
            fn (Inventory $inv): bool => (int) $inv->product_id === $productId
                && $inv->product_variant_id === null
        );
    }

    private function generateUniqueOrderNumber(): string
    {
        for ($attempt = 0; $attempt < 10; $attempt++) {
            $candidate = sprintf('VELORA-%s-%s', now()->format('Ymd'), strtoupper(Str::random(6)));
            if (! Order::withTrashed()->where('order_number', $candidate)->exists()) {
                return $candidate;
            }
        }

        return sprintf('VELORA-%s-%s', now()->format('YmdHis'), strtoupper(Str::random(4)));
    }

    private function nullableTrim(mixed $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }
        $trimmed = trim($value);

        return $trimmed !== '' ? $trimmed : null;
    }
}
