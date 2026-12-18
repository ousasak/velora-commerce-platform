<?php

namespace App\Http\Controllers\Api\V1\Storefront;

use App\Actions\Storefront\Checkout\CreateCheckoutOrderAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Storefront\StoreCheckoutRequest;
use App\Http\Resources\Customer\OrderResource;
use App\Models\Order\Order;
use App\Services\Order\ShippingCalculator;
use App\Services\Payment\PaymentGatewayManager;
use App\Support\ApiResponse;
use App\Support\CambodiaProvinces;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CheckoutController extends Controller
{
    public function __construct(
        private readonly CreateCheckoutOrderAction $createCheckoutOrder,
        private readonly ShippingCalculator $shippingCalculator,
        private readonly PaymentGatewayManager $paymentGatewayManager,
    ) {}

    public function options(): JsonResponse
    {
        return ApiResponse::success([
            'provinces' => CambodiaProvinces::all(),
            'shipping' => $this->shippingCalculator->config(),
            'shipping_methods' => ShippingCalculator::supportedMethods(),
            'payment_methods' => array_values($this->paymentGatewayManager->methodAvailability()),
        ], 'Checkout options retrieved');
    }

    public function store(StoreCheckoutRequest $request): JsonResponse
    {
        $user = auth('api')->user();
        if ($user !== null && ! $user->is_active) {
            return ApiResponse::error('This account has been deactivated.', 403);
        }

        $result = $this->createCheckoutOrder->execute($request->validated(), $user);
        $order = $result['order'];

        $response = [
            'order' => new OrderResource($order),
        ];

        if ($result['guest_access_token'] !== null) {
            $response['guest_access_token'] = $result['guest_access_token'];
        }

        return ApiResponse::success(
            $response,
            $result['deduplicated'] ? 'Order already created' : 'Order placed successfully',
            $result['deduplicated'] ? 200 : 201
        );
    }

    public function showOrder(Request $request, string $orderNumber): JsonResponse
    {
        $user = auth('api')->user();
        if ($user !== null && ! $user->is_active) {
            return ApiResponse::error('This account has been deactivated.', 403);
        }

        $order = Order::query()
            ->where('order_number', $orderNumber)
            ->with(['items', 'payments.transactions', 'shipments', 'coupon'])
            ->first();

        if (! $order) {
            return ApiResponse::error('Order not found.', 404);
        }

        if ($order->user_id !== null) {
            if ($user === null || (int) $order->user_id !== (int) $user->id) {
                return ApiResponse::error('Order not found.', 404);
            }
        } else {
            $token = trim((string) $request->query('token', ''));
            $storedToken = (string) ($order->guest_access_token ?? '');
            if ($token === '' || $storedToken === '' || ! hash_equals($storedToken, $token)) {
                return ApiResponse::error('Order not found.', 404);
            }
        }

        return ApiResponse::success([
            'order' => new OrderResource($order),
        ], 'Order retrieved');
    }
}
