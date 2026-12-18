<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('reviews', function (Blueprint $table): void {
            if (! Schema::hasColumn('reviews', 'order_item_id')) {
                $table->foreignId('order_item_id')->nullable()->after('order_id')->constrained('order_items')->nullOnDelete();
            }
            if (! Schema::hasColumn('reviews', 'skin_type')) {
                $table->string('skin_type', 60)->nullable()->after('body');
            }
            if (! Schema::hasColumn('reviews', 'shade')) {
                $table->string('shade', 100)->nullable()->after('skin_type');
            }
            if (! Schema::hasColumn('reviews', 'status')) {
                $table->string('status', 32)->default('pending')->index()->after('is_approved');
            }
            if (! Schema::hasColumn('reviews', 'is_verified_purchase')) {
                $table->boolean('is_verified_purchase')->default(false)->index()->after('status');
            }
            if (! Schema::hasColumn('reviews', 'rejection_reason')) {
                $table->text('rejection_reason')->nullable()->after('is_verified_purchase');
            }
            if (! Schema::hasColumn('reviews', 'moderated_by')) {
                $table->foreignId('moderated_by')->nullable()->after('rejection_reason')->constrained('users')->nullOnDelete();
            }
            if (! Schema::hasColumn('reviews', 'moderated_at')) {
                $table->timestamp('moderated_at')->nullable()->after('moderated_by');
            }
        });

        if (! Schema::hasTable('stock_movements')) {
            Schema::create('stock_movements', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('inventory_id')->constrained('inventories')->cascadeOnDelete();
                $table->foreignId('product_id')->constrained('products')->cascadeOnDelete();
                $table->foreignId('product_variant_id')->nullable()->constrained('product_variants')->nullOnDelete();
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->foreignId('order_id')->nullable()->constrained('orders')->nullOnDelete();
                $table->string('type', 32)->index();
                $table->integer('quantity_before');
                $table->integer('quantity_delta');
                $table->integer('quantity_after');
                $table->string('reason', 500)->nullable();
                $table->json('meta')->nullable();
                $table->timestamps();

                $table->index(['product_id', 'created_at']);
                $table->index(['inventory_id', 'created_at']);
            });
        }

        if (! Schema::hasTable('order_status_histories')) {
            Schema::create('order_status_histories', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('order_id')->constrained('orders')->cascadeOnDelete();
                $table->foreignId('changed_by')->nullable()->constrained('users')->nullOnDelete();
                $table->string('from_status', 32)->nullable();
                $table->string('to_status', 32)->index();
                $table->string('reason', 500)->nullable();
                $table->timestamp('created_at')->nullable();

                $table->index(['order_id', 'created_at']);
            });
        }

        Schema::table('orders', function (Blueprint $table): void {
            if (! Schema::hasColumn('orders', 'stock_restored_at')) {
                $table->timestamp('stock_restored_at')->nullable()->after('telegram_notified_at');
            }
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table): void {
            if (Schema::hasColumn('orders', 'stock_restored_at')) {
                $table->dropColumn('stock_restored_at');
            }
        });

        Schema::dropIfExists('order_status_histories');
        Schema::dropIfExists('stock_movements');

        Schema::table('reviews', function (Blueprint $table): void {
            if (Schema::hasColumn('reviews', 'moderated_by')) {
                $table->dropConstrainedForeignId('moderated_by');
            }
            if (Schema::hasColumn('reviews', 'order_item_id')) {
                $table->dropConstrainedForeignId('order_item_id');
            }
            if (Schema::hasIndex('reviews', 'reviews_status_index')) {
                $table->dropIndex('reviews_status_index');
            }
            if (Schema::hasIndex('reviews', 'reviews_is_verified_purchase_index')) {
                $table->dropIndex('reviews_is_verified_purchase_index');
            }
            foreach (['skin_type', 'shade', 'status', 'is_verified_purchase', 'rejection_reason', 'moderated_at'] as $column) {
                if (Schema::hasColumn('reviews', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
