<?php

namespace App\Http\Resources\Storefront;

use App\Models\Catalog\Product;
use App\Models\Catalog\ProductVariant;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Product */
class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $variantsLoaded = $this->relationLoaded('activeVariants');
        $activeVariants = $variantsLoaded
            ? $this->activeVariants
                ->filter(fn (ProductVariant $variant): bool => (bool) $variant->is_active)
                ->values()
            : collect();

        $hasLoadedActiveVariants = $variantsLoaded && $activeVariants->isNotEmpty();

        $stockQuantity = $hasLoadedActiveVariants
            ? $activeVariants->sum(fn (ProductVariant $variant): int => $this->resolveVariantStock($variant))
            : $this->resolveBaseStock();

        $lowStockThreshold = $this->relationLoaded('baseInventory') && $this->baseInventory
            ? max(1, (int) $this->baseInventory->low_stock_threshold)
            : 5;

        return [
            'id' => $this->id,
            'category_id' => $this->category_id,
            'brand_id' => $this->brand_id,
            'name' => $this->name,
            'slug' => $this->slug,
            'sku' => $this->sku,
            'short_description' => $this->short_description,
            'description' => $this->description,
            'price' => (float) $this->price,
            'compare_at_price' => $this->compare_at_price !== null ? (float) $this->compare_at_price : null,
            'cost_price' => $this->cost_price !== null ? (float) $this->cost_price : null,
            'stock_quantity' => max(0, (int) $stockQuantity),
            'low_stock_threshold' => $lowStockThreshold,
            'track_inventory' => (bool) $this->track_inventory,
            'is_active' => (bool) $this->is_active,
            'is_featured' => (bool) $this->is_featured,
            'average_rating' => (float) $this->average_rating,
            'reviews_count' => (int) $this->reviews_count,
            'sales_count' => (int) $this->sales_count,
            'meta_title' => $this->meta_title,
            'meta_description' => $this->meta_description,
            'published_at' => $this->published_at?->toISOString(),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
            'category' => $this->whenLoaded('category', fn () => $this->category ? [
                'id' => $this->category->id,
                'name' => $this->category->name,
                'slug' => $this->category->slug,
            ] : null),
            'brand' => $this->whenLoaded('brand', fn () => $this->brand ? [
                'id' => $this->brand->id,
                'name' => $this->brand->name,
                'slug' => $this->brand->slug,
            ] : null),
            'primary_image' => $this->whenLoaded('primaryImage', fn () => $this->primaryImage ? [
                'id' => $this->primaryImage->id,
                'path' => $this->primaryImage->url ?: $this->primaryImage->path,
                'url' => $this->primaryImage->url ?: $this->primaryImage->path,
                'alt_text' => $this->primaryImage->alt_text,
            ] : null),
            'images' => $this->whenLoaded('images', fn () => $this->images
                ->map(fn ($image) => [
                    'id' => $image->id,
                    'path' => $image->url ?: $image->path,
                    'url' => $image->url ?: $image->path,
                    'alt_text' => $image->alt_text,
                    'is_primary' => (bool) $image->is_primary,
                    'sort_order' => (int) $image->sort_order,
                ])
                ->values()
                ->all()),
            'variants' => $this->whenLoaded('activeVariants', fn () => $activeVariants
                ->map(function (ProductVariant $variant): array {
                    $variantPrice = $variant->price !== null
                        ? (float) $variant->price
                        : (float) $this->price;

                    $variantCompareAtPrice = $variant->compare_at_price !== null
                        ? (float) $variant->compare_at_price
                        : ($variant->price === null && $this->compare_at_price !== null
                            ? (float) $this->compare_at_price
                            : null);

                    $variantThreshold = $variant->relationLoaded('inventory') && $variant->inventory
                        ? max(1, (int) $variant->inventory->low_stock_threshold)
                        : 5;

                    return [
                        'id' => $variant->id,
                        'sku' => $variant->sku,
                        'name' => $variant->name,
                        'price' => $variantPrice,
                        'compare_at_price' => $variantCompareAtPrice,
                        'stock_quantity' => $this->resolveVariantStock($variant),
                        'low_stock_threshold' => $variantThreshold,
                        'attribute_data' => $variant->attribute_data,
                        'is_active' => (bool) $variant->is_active,
                    ];
                })
                ->values()
                ->all()),
        ];
    }

    private function resolveVariantStock(ProductVariant $variant): int
    {
        if ($variant->relationLoaded('inventory') && $variant->inventory) {
            return $variant->inventory->availableQuantity();
        }

        return max(0, (int) $variant->stock_quantity);
    }

    private function resolveBaseStock(): int
    {
        if ($this->relationLoaded('baseInventory') && $this->baseInventory) {
            return $this->baseInventory->availableQuantity();
        }

        return max(0, (int) $this->stock_quantity);
    }
}
