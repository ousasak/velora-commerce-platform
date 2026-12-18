<?php

namespace App\Http\Controllers\Api\V1\Storefront;

use App\Actions\Storefront\Payment\UploadPaymentProofAction;
use App\Actions\Storefront\Payment\VerifyGatewayPaymentAction;
use App\Enums\Order\PaymentMethod;
use App\Enums\Order\PaymentStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Storefront\UploadPaymentProofRequest;
use App\Http\Resources\Customer\OrderResource;
use App\Http\Resources\Order\PaymentResource;
use App\Models\Order\Order;
use App\Models\Order\Payment;
use App\Services\Payment\AbaPayWayService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PaymentController extends Controller
{
    public function __construct(
        private readonly VerifyGatewayPaymentAction $verifyGatewayPayment,
        private readonly UploadPaymentProofAction $uploadPaymentProof,
        private readonly AbaPayWayService $abaPayWayService,
    ) {}

    public function show(Request $request, string $orderNumber): JsonResponse
    {
        $order = $this->resolveAuthorizedOrder($request, $orderNumber);
        if (! $order) {
            return ApiResponse::error('Order not found.', 404);
        }

        $payment = $order->payments()->with('transactions')->latest('id')->first();
        if (! $payment) {
            return ApiResponse::error('Payment record not found.', 404);
        }

        $abaCheckout = null;
        if (
            $payment->method === PaymentMethod::AbaPayWay->value
            && $payment->status !== PaymentStatus::Paid->value
            && $this->abaPayWayService->isConfigured()
        ) {
            $order->loadMissing('items');
            $frontendOrigin = rtrim((string) env('FRONTEND_USER_URL', 'http://localhost:3000'), '/');
            $guestSuffix = $order->guest_access_token ? '?token='.urlencode($order->guest_access_token) : '';
            $returnUrl = "{$frontendOrigin}/checkout/success/{$order->order_number}{$guestSuffix}";
            $abaCheckout = $this->abaPayWayService->buildPurchaseRequest($order, $payment, $returnUrl, $returnUrl, $returnUrl);
        }

        return ApiResponse::success([
            'order_number' => $order->order_number,
            'order_status' => $order->status,
            'payment_status' => $order->payment_status,
            'payment' => new PaymentResource($payment),
            'aba_checkout' => $abaCheckout,
        ], 'Payment status retrieved');
    }

    public function initialize(Request $request, string $orderNumber): JsonResponse
    {
        $order = $this->resolveAuthorizedOrder($request, $orderNumber);
        if (! $order) {
            return ApiResponse::error('Order not found.', 404);
        }

        $validated = $request->validate([
            'return_url' => ['nullable', 'url', 'max:500'],
            'cancel_url' => ['nullable', 'url', 'max:500'],
        ]);

        $result = $this->verifyGatewayPayment->initialize(
            $order,
            $validated['return_url'] ?? null,
            $validated['cancel_url'] ?? null,
        );

        return ApiResponse::success([
            'payment' => new PaymentResource($result['payment']),
            'aba_checkout' => $result['aba_checkout'],
        ], 'Payment initialized');
    }

    public function verify(Request $request, string $orderNumber): JsonResponse
    {
        $order = $this->resolveAuthorizedOrder($request, $orderNumber);
        if (! $order) {
            return ApiResponse::error('Order not found.', 404);
        }

        $result = $this->verifyGatewayPayment->verify($order);

        return ApiResponse::success([
            'verified' => $result['verified'],
            'status' => $result['status'],
            'message' => $result['message'],
            'payment' => new PaymentResource($result['payment']),
            'order' => new OrderResource($result['order']->load(['items', 'payments', 'shipments', 'coupon'])),
        ], $result['message']);
    }

    public function uploadProof(UploadPaymentProofRequest $request, string $orderNumber): JsonResponse
    {
        $order = $this->resolveAuthorizedOrder($request, $orderNumber);
        if (! $order) {
            return ApiResponse::error('Order not found.', 404);
        }

        $payment = $this->uploadPaymentProof->execute(
            $order,
            $request->file('receipt'),
            $request->validated('reference_note'),
        );

        return ApiResponse::success([
            'payment' => new PaymentResource($payment),
        ], 'Payment receipt uploaded for verification', 201);
    }

    public function abaCallback(Request $request): JsonResponse
    {
        $payload = $request->all();
        if (! $this->abaPayWayService->verifyCallbackSignature($payload)) {
            return ApiResponse::error('Invalid callback signature.', 403);
        }

        $tranId = trim((string) ($payload['tran_id'] ?? ''));
        if ($tranId === '') {
            return ApiResponse::error('Missing transaction reference.', 422);
        }

        $payment = Payment::query()
            ->where('provider', 'aba_payway')
            ->where('payment_reference', $tranId)
            ->with('order')
            ->first();

        if (! $payment || ! $payment->order) {
            return ApiResponse::error('Payment record not found.', 404);
        }

        $result = $this->verifyGatewayPayment->verify($payment->order, $payload);

        return ApiResponse::success([
            'verified' => $result['verified'],
            'status' => $result['status'],
        ], $result['message']);
    }

    private function resolveAuthorizedOrder(Request $request, string $orderNumber): ?Order
    {
        $user = auth('api')->user();
        if ($user !== null && ! $user->is_active) {
            abort(403, 'This account has been deactivated.');
        }

        $order = Order::query()
            ->where('order_number', $orderNumber)
            ->first();

        if (! $order) {
            return null;
        }

        if ($order->user_id !== null) {
            if ($user === null || (int) $order->user_id !== (int) $user->id) {
                return null;
            }

            return $order;
        }

        $token = trim((string) ($request->query('token') ?? $request->input('token') ?? $request->header('X-Guest-Order-Token', '')));
        $stored = (string) ($order->guest_access_token ?? '');

        if ($token === '' || $stored === '' || ! hash_equals($stored, $token)) {
            return null;
        }

        return $order;
    }
}
