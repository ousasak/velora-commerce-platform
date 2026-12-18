<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Actions\Admin\Payment\CollectCodPaymentAction;
use App\Actions\Admin\Payment\RejectPaymentProofAction;
use App\Actions\Admin\Payment\VerifyManualPaymentAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\CollectCodRequest;
use App\Http\Requests\Admin\RejectPaymentRequest;
use App\Http\Requests\Admin\VerifyPaymentRequest;
use App\Http\Resources\Customer\OrderResource;
use App\Http\Resources\Order\PaymentResource;
use App\Models\Order\Order;
use App\Services\CloudinaryService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

class OrderPaymentController extends Controller
{
    public function __construct(
        private readonly VerifyManualPaymentAction $verifyManualPayment,
        private readonly RejectPaymentProofAction $rejectPaymentProof,
        private readonly CollectCodPaymentAction $collectCodPayment,
        private readonly CloudinaryService $cloudinary,
    ) {}

    public function show(string $orderNumber): JsonResponse
    {
        $order = $this->findOrder($orderNumber);
        $payment = $order->payments()->with(['transactions', 'verifier:id,name'])->latest('id')->first();

        if (! $payment) {
            return ApiResponse::error('No payment record found for this order.', 404);
        }

        return ApiResponse::success([
            'order' => new OrderResource($order->load(['user:id,name,email,phone', 'items'])),
            'payment' => new PaymentResource($payment),
        ], 'Payment details retrieved');
    }

    public function receipt(string $orderNumber): Response
    {
        $order = $this->findOrder($orderNumber);
        $payment = $order->payments()->latest('id')->first();

        if (! $payment || (blank($payment->receipt_path) && blank($payment->receipt_url))) {
            return ApiResponse::error('No payment receipt uploaded for this order.', 404);
        }

        if ($payment->receipt_path && Storage::disk('local')->exists($payment->receipt_path)) {
            $absolute = Storage::disk('local')->path($payment->receipt_path);
            $mime = mime_content_type($absolute) ?: 'application/octet-stream';

            return response()->file($absolute, [
                'Content-Type' => $mime,
                'Cache-Control' => 'private, no-store',
            ]);
        }

        if ($payment->receipt_url && str_starts_with($payment->receipt_url, 'https://')) {
            try {
                $remote = Http::timeout(10)->get($payment->receipt_url);
                if ($remote->successful()) {
                    return response($remote->body(), 200, [
                        'Content-Type' => $remote->header('Content-Type') ?: 'application/octet-stream',
                        'Cache-Control' => 'private, no-store',
                    ]);
                }
            } catch (\Throwable) {
                // Fall through to 404 when remote receipt cannot be fetched.
            }
        }

        return ApiResponse::error('Receipt file unavailable.', 404);
    }

    public function verify(VerifyPaymentRequest $request, string $orderNumber): JsonResponse
    {
        $order = $this->findOrder($orderNumber);

        $payment = $this->verifyManualPayment->execute(
            $order,
            $request->user(),
            $request->validated('transaction_id'),
            $request->validated('note'),
            $request->ip(),
        );

        return ApiResponse::success([
            'order' => new OrderResource($order->fresh(['user:id,name,email,phone', 'items', 'payments.transactions'])),
            'payment' => new PaymentResource($payment),
        ], 'Payment verified successfully');
    }

    public function reject(RejectPaymentRequest $request, string $orderNumber): JsonResponse
    {
        $order = $this->findOrder($orderNumber);

        $payment = $this->rejectPaymentProof->execute(
            $order,
            $request->user(),
            (string) $request->validated('reason'),
            $request->ip(),
        );

        return ApiResponse::success([
            'order' => new OrderResource($order->fresh(['user:id,name,email,phone', 'items', 'payments.transactions'])),
            'payment' => new PaymentResource($payment),
        ], 'Payment proof rejected');
    }

    public function collect(CollectCodRequest $request, string $orderNumber): JsonResponse
    {
        $order = $this->findOrder($orderNumber);

        $payment = $this->collectCodPayment->execute(
            $order,
            $request->user(),
            $request->validated('note'),
            $request->ip(),
        );

        return ApiResponse::success([
            'order' => new OrderResource($order->fresh(['user:id,name,email,phone', 'items', 'payments.transactions'])),
            'payment' => new PaymentResource($payment),
        ], 'COD payment collected successfully');
    }

    private function findOrder(string $orderNumber): Order
    {
        return Order::query()
            ->where('order_number', $orderNumber)
            ->firstOrFail();
    }
}
