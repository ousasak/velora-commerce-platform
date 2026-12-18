<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('store_activities', function (Blueprint $table): void {
            $table->id();
            $table->string('title_en', 180);
            $table->string('title_km', 180);
            $table->text('description_en')->nullable();
            $table->text('description_km')->nullable();
            $table->string('image_url', 2048);
            $table->string('cloudinary_public_id', 255)->nullable();
            $table->string('activity_type', 40)->default('promotion');
            $table->string('location', 180)->nullable();
            $table->date('activity_date')->nullable();
            $table->string('link_url', 2048)->nullable();
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();

            $table->index(['is_active', 'sort_order']);
            $table->index('activity_type');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('store_activities');
    }
};
