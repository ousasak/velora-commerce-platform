<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (! Schema::hasColumn('orders', 'customer_name')) {
                $table->string('customer_name')->nullable()->after('coupon_id');
            }
            if (! Schema::hasColumn('orders', 'shipping_method')) {
                $table->string('shipping_method', 40)->default('standard')->after('shipping_total');
            }
            if (! Schema::hasColumn('orders', 'guest_access_token')) {
                $table->string('guest_access_token', 64)->nullable()->unique()->after('notes');
            }
            if (! Schema::hasColumn('orders', 'idempotency_key')) {
                $table->string('idempotency_key', 100)->nullable()->unique()->after('guest_access_token');
            }
        });

        Schema::table('order_items', function (Blueprint $table) {
            if (! Schema::hasColumn('order_items', 'variant_name')) {
                $table->string('variant_name')->nullable()->after('product_name');
            }
            if (! Schema::hasColumn('order_items', 'discount_amount')) {
                $table->decimal('discount_amount', 12, 2)->default(0)->after('unit_price');
            }
        });

        Schema::table('coupon_usages', function (Blueprint $table) {
            if (! Schema::hasColumn('coupon_usages', 'customer_email')) {
                $table->string('customer_email')->nullable()->index()->after('user_id');
            }
        });
    }

    public function down(): void
    {
        Schema::table('coupon_usages', function (Blueprint $table) {
            if (Schema::hasColumn('coupon_usages', 'customer_email')) {
                $table->dropIndex(['customer_email']);
                $table->dropColumn('customer_email');
            }
        });

        Schema::table('order_items', function (Blueprint $table) {
            foreach (['discount_amount', 'variant_name'] as $column) {
                if (Schema::hasColumn('order_items', $column)) {
                    $table->dropColumn($column);
                }
            }
        });

        Schema::table('orders', function (Blueprint $table) {
            foreach (['idempotency_key', 'guest_access_token'] as $uniqueColumn) {
                if (Schema::hasColumn('orders', $uniqueColumn)) {
                    $table->dropUnique([$uniqueColumn]);
                }
            }
            foreach (['idempotency_key', 'guest_access_token', 'shipping_method', 'customer_name'] as $column) {
                if (Schema::hasColumn('orders', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
