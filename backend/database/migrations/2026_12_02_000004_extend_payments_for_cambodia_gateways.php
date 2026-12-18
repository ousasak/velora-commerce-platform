<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (! Schema::hasColumn('orders', 'payment_method')) {
                $table->string('payment_method', 40)->default('cash_on_delivery')->after('payment_status');
            }
            if (! Schema::hasColumn('orders', 'telegram_notified_at')) {
                $table->timestamp('telegram_notified_at')->nullable()->after('placed_at');
            }
        });

        Schema::table('payments', function (Blueprint $table) {
            if (! Schema::hasColumn('payments', 'payment_reference')) {
                $table->string('payment_reference', 120)->nullable()->unique()->after('method');
            }
            if (! Schema::hasColumn('payments', 'qr_payload')) {
                $table->text('qr_payload')->nullable()->after('transaction_id');
            }
            if (! Schema::hasColumn('payments', 'qr_md5')) {
                $table->string('qr_md5', 32)->nullable()->index()->after('qr_payload');
            }
            if (! Schema::hasColumn('payments', 'qr_image_url')) {
                $table->string('qr_image_url')->nullable()->after('qr_md5');
            }
            if (! Schema::hasColumn('payments', 'checkout_url')) {
                $table->text('checkout_url')->nullable()->after('qr_image_url');
            }
            if (! Schema::hasColumn('payments', 'receipt_path')) {
                $table->string('receipt_path')->nullable()->after('checkout_url');
            }
            if (! Schema::hasColumn('payments', 'receipt_url')) {
                $table->string('receipt_url')->nullable()->after('receipt_path');
            }
            if (! Schema::hasColumn('payments', 'receipt_uploaded_at')) {
                $table->timestamp('receipt_uploaded_at')->nullable()->after('receipt_url');
            }
            if (! Schema::hasColumn('payments', 'proof_status')) {
                $table->string('proof_status', 40)->nullable()->after('receipt_uploaded_at');
            }
            if (! Schema::hasColumn('payments', 'rejection_reason')) {
                $table->text('rejection_reason')->nullable()->after('proof_status');
            }
            if (! Schema::hasColumn('payments', 'verified_by')) {
                $table->foreignId('verified_by')->nullable()->after('rejection_reason')->constrained('users')->nullOnDelete();
            }
            if (! Schema::hasColumn('payments', 'verified_at')) {
                $table->timestamp('verified_at')->nullable()->after('verified_by');
            }
            if (! Schema::hasColumn('payments', 'expires_at')) {
                $table->timestamp('expires_at')->nullable()->after('paid_at');
            }
            if (! Schema::hasColumn('payments', 'failure_reason')) {
                $table->text('failure_reason')->nullable()->after('expires_at');
            }

            $table->unique(['provider', 'transaction_id'], 'payments_provider_transaction_unique');
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropUnique('payments_provider_transaction_unique');

            if (Schema::hasColumn('payments', 'verified_by')) {
                $table->dropConstrainedForeignId('verified_by');
            }
            if (Schema::hasColumn('payments', 'payment_reference')) {
                $table->dropUnique(['payment_reference']);
            }
            if (Schema::hasColumn('payments', 'qr_md5')) {
                $table->dropIndex(['qr_md5']);
            }

            foreach ([
                'failure_reason',
                'expires_at',
                'verified_at',
                'rejection_reason',
                'proof_status',
                'receipt_uploaded_at',
                'receipt_url',
                'receipt_path',
                'checkout_url',
                'qr_image_url',
                'qr_md5',
                'qr_payload',
                'payment_reference',
            ] as $column) {
                if (Schema::hasColumn('payments', $column)) {
                    $table->dropColumn($column);
                }
            }
        });

        Schema::table('orders', function (Blueprint $table) {
            foreach (['telegram_notified_at', 'payment_method'] as $column) {
                if (Schema::hasColumn('orders', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
