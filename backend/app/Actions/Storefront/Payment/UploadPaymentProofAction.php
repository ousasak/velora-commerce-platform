<?php

namespace App\Actions\Storefront\Payment;

use App\Enums\Order\PaymentStatus;
use App\Models\Order\Order;
use App\Models\Order\Payment;
use App\Models\Order\PaymentTransaction;
use App\Services\CloudinaryService;
use App\Services\Telegram\TelegramNotificationService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Securely validates and stores customer-uploaded payment receipts for manual review.
 * Never marks a payment as paid automatically.
 */
class UploadPaymentProofAction
{
    private const ALLOWED_MIMES = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'application/pdf' => 'pdf',
    ];

    public function __construct(
        private readonly CloudinaryService $cloudinary,
        private readonly TelegramNotificationService $telegram,
    ) {}

    public function execute(Order $order, UploadedFile $file, ?string $referenceNote = null): Payment
    {
        $realPath = $file->getRealPath();
        if ($realPath === false || ! is_file($realPath)) {
            throw ValidationException::withMessages([
                'receipt' => ['Uploaded receipt file is invalid.'],
            ]);
        }

        $contents = file_get_contents($realPath);
        if ($contents === false || $contents === '') {
            throw ValidationException::withMessages([
                'receipt' => ['Uploaded receipt file is empty or unreadable.'],
            ]);
        }

        $detectedMime = $this->detectRealMime($realPath, $contents);
        if ($detectedMime === null || ! isset(self::ALLOWED_MIMES[$detectedMime])) {
            throw ValidationException::withMessages([
                'receipt' => ['Receipt must be a valid JPG, PNG, WebP image, or PDF document.'],
            ]);
        }

        $extension = self::ALLOWED_MIMES[$detectedMime];
        $resourceType = $extension === 'pdf' ? 'raw' : 'image';
        $safeFilename = 'receipt-'.Str::slug($order->order_number).'-'.Str::random(8).'.'.$extension;

        $payment = DB::transaction(function () use ($order, $contents, $safeFilename, $resourceType, $referenceNote): Payment {
            /** @var ?Payment $payment */
            $payment = Payment::query()
                ->where('order_id', $order->id)
                ->latest('id')
                ->lockForUpdate()
                ->first();

            if (! $payment) {
                throw ValidationException::withMessages([
                    'receipt' => ['No payment record found for this order.'],
                ]);
            }

            if ($payment->status === PaymentStatus::Paid->value || $payment->proof_status === 'approved') {
                throw ValidationException::withMessages([
                    'receipt' => ['An approved or paid payment cannot have its receipt replaced.'],
                ]);
            }

            $receiptPath = null;
            $receiptUrl = null;

            if ($this->cloudinary->isConfigured()) {
                $uploaded = $this->cloudinary->uploadPaymentReceipt(
                    $contents,
                    $safeFilename,
                    pathinfo($safeFilename, PATHINFO_FILENAME),
                    $resourceType,
                );
                $receiptPath = $uploaded['public_id'];
                $receiptUrl = $uploaded['secure_url'];
            } else {
                $relativePath = 'receipts/'.$order->order_number.'/'.$safeFilename;
                Storage::disk('local')->put($relativePath, $contents);
                $receiptPath = $relativePath;
            }

            $payment->update([
                'receipt_path' => $receiptPath,
                'receipt_url' => $receiptUrl,
                'receipt_uploaded_at' => now(),
                'proof_status' => 'pending_review',
                'rejection_reason' => null,
                'meta' => array_merge($payment->meta ?? [], [
                    'receipt_note' => $referenceNote ? trim($referenceNote) : null,
                ]),
            ]);

            PaymentTransaction::query()->create([
                'payment_id' => $payment->id,
                'type' => 'proof_upload',
                'status' => $payment->status,
                'amount' => $payment->amount,
                'provider_reference' => $payment->payment_reference,
                'payload' => [
                    'proof_status' => 'pending_review',
                    'note' => $referenceNote,
                ],
            ]);

            return $payment->fresh(['transactions']) ?? $payment;
        });

        $this->telegram->sendPaymentLifecycleAlert(
            $order,
            $payment,
            'Payment Proof Submitted',
            $referenceNote ?: 'Awaiting admin verification.'
        );

        return $payment;
    }

    private function detectRealMime(string $realPath, string $contents): ?string
    {
        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($realPath);

        if ($mime === 'application/pdf') {
            return str_starts_with($contents, '%PDF-') ? 'application/pdf' : null;
        }

        if (in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
            $imageInfo = @getimagesize($realPath);

            return is_array($imageInfo) && isset($imageInfo['mime']) && $imageInfo['mime'] === $mime
                ? $mime
                : null;
        }

        return null;
    }
}
