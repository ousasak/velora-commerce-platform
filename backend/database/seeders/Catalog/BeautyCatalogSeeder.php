<?php

namespace Database\Seeders\Catalog;

use App\Support\CatalogCache;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class BeautyCatalogSeeder extends Seeder
{
    private const CATEGORY_IMAGES = [
        'skincare' => '/storage/images/categories/beauty/skincare.jpg',
        'cosmetics' => '/storage/images/categories/beauty/cosmetics.jpg',
        'perfume' => '/storage/images/categories/beauty/perfume.jpg',
        'sun-care-serums' => '/storage/images/categories/beauty/sun-care-serums.jpg',
        'gift-travel-sets' => '/storage/images/categories/beauty/gift-travel-sets.jpg',
    ];

    public function run(): void
    {
        $result = DB::transaction(function (): array {
            $now = now();

            $categories = [
                'skincare' => [
                    'name' => 'Skincare',
                    'description' => 'Gentle cleansers and overnight sleeping masks for daily hydration and barrier care.',
                ],
                'cosmetics' => [
                    'name' => 'Cosmetics',
                    'description' => 'Velvet lip tints, luminous cushion foundations, cream blushes, and curling mascaras.',
                ],
                'perfume' => [
                    'name' => 'Perfume',
                    'description' => 'Signature Eau de Parfum and discovery coffrets crafted for lasting elegance.',
                ],
                'sun-care-serums' => [
                    'name' => 'Sun Care & Serums',
                    'description' => 'Targeted Vitamin C, Niacinamide drops, and featherlight SPF50+ sun care.',
                ],
                'gift-travel-sets' => [
                    'name' => 'Gift & Travel Sets',
                    'description' => 'Curated beauty ritual boxes, mini makeup duos, and travel skincare pouches.',
                ],
            ];

            $categoryRows = [];
            foreach ($categories as $slug => $meta) {
                $categoryRows[] = [
                    'name' => $meta['name'],
                    'slug' => $slug,
                    'description' => $meta['description'],
                    'image' => self::CATEGORY_IMAGES[$slug],
                    'is_active' => true,
                    'sort_order' => count($categoryRows) + 1,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
            DB::table('categories')->insertOrIgnore($categoryRows);

            foreach (self::CATEGORY_IMAGES as $slug => $imagePath) {
                DB::table('categories')
                    ->where('slug', $slug)
                    ->where(function ($query): void {
                        $query->whereNull('image')->orWhere('image', '');
                    })
                    ->update([
                        'image' => $imagePath,
                        'updated_at' => $now,
                    ]);
            }

            $categoryIds = DB::table('categories')
                ->whereIn('slug', array_keys($categories))
                ->whereNull('deleted_at')
                ->pluck('id', 'slug')
                ->all();
            if (count($categoryIds) !== count($categories)) {
                throw new RuntimeException('Could not resolve all beauty categories.');
            }

            $brands = [
                'velora-botanics' => [
                    'name' => 'Velora Botanics',
                    'description' => 'Botanical daily cleansers, barrier masks, and hydration travel kits.',
                ],
                'velora-glow' => [
                    'name' => 'Velora Glow',
                    'description' => 'Concentrated brightening serums, pore drops, and daily UV defense.',
                ],
                'velora-atelier' => [
                    'name' => 'Velora Atelier',
                    'description' => 'Fine Eau de Parfum and discovery fragrance coffrets.',
                ],
                'velora-color' => [
                    'name' => 'Velora Color',
                    'description' => 'Weightless lip tints, silk cushions, cream blushes, and lash essentials.',
                ],
            ];

            $brandRows = [];
            foreach ($brands as $slug => $meta) {
                $brandRows[] = [
                    'name' => $meta['name'],
                    'slug' => $slug,
                    'description' => $meta['description'],
                    'is_active' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
            DB::table('brands')->insertOrIgnore($brandRows);

            $brandIds = DB::table('brands')
                ->whereIn('slug', array_keys($brands))
                ->whereNull('deleted_at')
                ->pluck('id', 'slug')
                ->all();
            if (count($brandIds) !== count($brands)) {
                throw new RuntimeException('Could not resolve all beauty brands.');
            }

            $catalog = $this->catalogDefinitions();

            $productRows = [];
            $productSkus = [];
            $productMetaBySku = [];
            $variantRows = [];
            $variantSkus = [];

            foreach ($catalog as $index => $item) {
                $sku = sprintf('VLR-BTY-%04d', $index + 1);
                $slug = $item['slug'];
                $productSkus[] = $sku;
                $publishedAt = $now->copy()->subMinutes($index * 15);

                $variants = $item['variants'];
                $totalStock = array_sum(array_column($variants, 'stock'));

                $productMetaBySku[$sku] = [
                    'name' => $item['name'],
                    'slug' => $slug,
                    'image' => '/storage/images/products/beauty/'.$slug.'.jpg',
                    'is_featured' => $item['featured'],
                    'published_at' => $publishedAt,
                ];

                $productRows[] = [
                    'category_id' => $categoryIds[$item['category']],
                    'brand_id' => $brandIds[$item['brand']],
                    'name' => $item['name'],
                    'slug' => $slug,
                    'sku' => $sku,
                    'short_description' => $item['short_description'],
                    'description' => $item['description'],
                    'price' => number_format($item['price'], 2, '.', ''),
                    'compare_at_price' => $item['compare_at_price'] !== null
                        ? number_format($item['compare_at_price'], 2, '.', '')
                        : null,
                    'cost_price' => number_format($item['price'] * 0.55, 2, '.', ''),
                    'stock_quantity' => $totalStock,
                    'track_inventory' => true,
                    'is_active' => true,
                    'is_featured' => $item['featured'],
                    'average_rating' => number_format($item['rating'], 2, '.', ''),
                    'reviews_count' => $item['reviews_count'],
                    'sales_count' => $item['sales_count'],
                    'meta_title' => $item['name'].' | Velora Store',
                    'meta_description' => $item['short_description'],
                    'published_at' => $publishedAt,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];

                foreach ($variants as $vIndex => $variant) {
                    $variantSku = sprintf('%s-V%d', $sku, $vIndex + 1);
                    $variantSkus[] = $variantSku;
                    $variantPrice = $variant['price'] ?? $item['price'];
                    $variantCompare = $variant['compare_at_price'] ?? $item['compare_at_price'];

                    $variantRows[] = [
                        'product_sku' => $sku,
                        'sku' => $variantSku,
                        'name' => $variant['label'],
                        'price' => number_format($variantPrice, 2, '.', ''),
                        'compare_at_price' => $variantCompare !== null
                            ? number_format($variantCompare, 2, '.', '')
                            : null,
                        'stock_quantity' => $variant['stock'],
                        'is_active' => true,
                        'attribute_data' => json_encode(
                            [$item['variant_key'] => $variant['label']],
                            JSON_THROW_ON_ERROR
                        ),
                        'created_at' => $now,
                        'updated_at' => $now,
                    ];
                }
            }

            $expectedProducts = count($catalog);
            $insertedProducts = DB::table('products')->insertOrIgnore($productRows);
            $productIdBySku = DB::table('products')
                ->whereIn('sku', $productSkus)
                ->pluck('id', 'sku')
                ->all();
            if (count($productIdBySku) !== $expectedProducts) {
                throw new RuntimeException('Could not resolve all beauty products.');
            }

            $variantInsertRows = [];
            foreach ($variantRows as $variant) {
                $variantInsertRows[] = [
                    'product_id' => $productIdBySku[$variant['product_sku']],
                    'sku' => $variant['sku'],
                    'name' => $variant['name'],
                    'price' => $variant['price'],
                    'compare_at_price' => $variant['compare_at_price'],
                    'stock_quantity' => $variant['stock_quantity'],
                    'is_active' => $variant['is_active'],
                    'attribute_data' => $variant['attribute_data'],
                    'created_at' => $variant['created_at'],
                    'updated_at' => $variant['updated_at'],
                ];
            }
            $insertedVariants = DB::table('product_variants')->insertOrIgnore($variantInsertRows);

            $variantIdBySku = DB::table('product_variants')
                ->whereIn('sku', $variantSkus)
                ->pluck('id', 'sku')
                ->all();
            if (count($variantIdBySku) !== count($variantSkus)) {
                throw new RuntimeException('Could not resolve all beauty product variants.');
            }

            $inventoryRows = [];
            foreach ($variantRows as $variant) {
                $inventoryRows[] = [
                    'product_id' => $productIdBySku[$variant['product_sku']],
                    'product_variant_id' => $variantIdBySku[$variant['sku']],
                    'quantity' => $variant['stock_quantity'],
                    'reserved_quantity' => 0,
                    'low_stock_threshold' => 5,
                    'warehouse' => 'main',
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
            $insertedInventory = DB::table('inventories')->insertOrIgnore($inventoryRows);

            $productIdsWithImages = DB::table('product_images')
                ->whereIn('product_id', array_values($productIdBySku))
                ->pluck('product_id')
                ->all();
            $hasImageSet = array_flip($productIdsWithImages);

            $imageInsertRows = [];
            foreach ($productIdBySku as $sku => $productId) {
                if (isset($hasImageSet[$productId])) {
                    continue;
                }
                $meta = $productMetaBySku[$sku];
                $imageInsertRows[] = [
                    'product_id' => $productId,
                    'path' => $meta['image'],
                    'url' => $meta['image'],
                    'alt_text' => $meta['name'],
                    'sort_order' => 0,
                    'is_primary' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
            if ($imageInsertRows !== []) {
                DB::table('product_images')->insert($imageInsertRows);
            }

            DB::table('coupons')->insertOrIgnore([
                [
                    'code' => 'WELCOME10',
                    'name' => 'Welcome 10% Off Beauty',
                    'type' => 'percentage',
                    'value' => '10.00',
                    'min_order_amount' => '25.00',
                    'max_discount_amount' => '20.00',
                    'usage_limit' => 1000,
                    'usage_count' => 0,
                    'per_user_limit' => 2,
                    'is_active' => true,
                    'starts_at' => $now->copy()->subDay(),
                    'ends_at' => $now->copy()->addMonths(6),
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'code' => 'BEAUTY5',
                    'name' => '$5 Off Skincare & Perfume',
                    'type' => 'fixed',
                    'value' => '5.00',
                    'min_order_amount' => '30.00',
                    'max_discount_amount' => null,
                    'usage_limit' => 1000,
                    'usage_count' => 0,
                    'per_user_limit' => 3,
                    'is_active' => true,
                    'starts_at' => $now->copy()->subDay(),
                    'ends_at' => $now->copy()->addMonths(6),
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
            ]);

            return [
                'products' => $insertedProducts,
                'variants' => $insertedVariants,
                'inventory' => $insertedInventory,
                'images' => count($imageInsertRows),
            ];
        });

        CatalogCache::bust();

        $this->command?->info(sprintf(
            'Beauty catalog import complete: %d new products, %d new variants, %d inventory rows, and %d new product images.',
            $result['products'],
            $result['variants'],
            $result['inventory'],
            $result['images']
        ));
    }

    /**
     * @return list<array{
     *   slug: string,
     *   name: string,
     *   category: string,
     *   brand: string,
     *   price: float,
     *   compare_at_price: ?float,
     *   featured: bool,
     *   rating: float,
     *   reviews_count: int,
     *   sales_count: int,
     *   short_description: string,
     *   description: string,
     *   variant_key: string,
     *   variants: list<array{label: string, stock: int, price?: float, compare_at_price?: ?float}>
     * }>
     */
    private function catalogDefinitions(): array
    {
        return [
            [
                'slug' => 'velora-lumiere-eau-de-parfum',
                'name' => 'Velora Lumiere Eau de Parfum',
                'category' => 'perfume',
                'brand' => 'velora-atelier',
                'price' => 58.00,
                'compare_at_price' => 68.00,
                'featured' => true,
                'rating' => 4.90,
                'reviews_count' => 42,
                'sales_count' => 118,
                'short_description' => 'Luminous floral-musk Eau de Parfum with pear blossom, white jasmine, and warm cashmere wood.',
                'description' => 'Velora Lumiere Eau de Parfum blends sparkling pear blossom and bergamot with a heart of white jasmine, damascena rose, and soft cashmere wood for an effortless all-day signature trail.',
                'variant_key' => 'volume',
                'variants' => [
                    ['label' => '30ml', 'stock' => 14, 'price' => 42.00, 'compare_at_price' => 48.00],
                    ['label' => '50ml', 'stock' => 18, 'price' => 58.00, 'compare_at_price' => 68.00],
                    ['label' => '100ml', 'stock' => 10, 'price' => 84.00, 'compare_at_price' => 96.00],
                ],
            ],
            [
                'slug' => 'velora-vitamin-c-radiance-serum',
                'name' => 'Velora Vitamin C Radiance Serum',
                'category' => 'sun-care-serums',
                'brand' => 'velora-glow',
                'price' => 34.00,
                'compare_at_price' => 40.00,
                'featured' => true,
                'rating' => 4.85,
                'reviews_count' => 38,
                'sales_count' => 145,
                'short_description' => '15% stabilized Vitamin C + ferulic serum for visibly brighter, even-toned glass skin.',
                'description' => 'Formulated for humid tropical climates, this fast-absorbing antioxidant serum targets dullness and dark spots while boosting radiance without sticky residue.',
                'variant_key' => 'volume',
                'variants' => [
                    ['label' => '30ml', 'stock' => 22, 'price' => 34.00, 'compare_at_price' => 40.00],
                    ['label' => '50ml', 'stock' => 12, 'price' => 46.00, 'compare_at_price' => 54.00],
                ],
            ],
            [
                'slug' => 'velora-luminous-silk-cushion-spf45',
                'name' => 'Velora Luminous Silk Cushion SPF45',
                'category' => 'cosmetics',
                'brand' => 'velora-color',
                'price' => 31.00,
                'compare_at_price' => 36.00,
                'featured' => true,
                'rating' => 4.80,
                'reviews_count' => 31,
                'sales_count' => 96,
                'short_description' => 'Breathable buildable cushion foundation with satin glow finish and SPF45 PA+++ protection.',
                'description' => 'Designed to resist heat and humidity, Velora Luminous Silk Cushion delivers seamless medium-to-full coverage with hyaluronic moisture and zero caking.',
                'variant_key' => 'shade',
                'variants' => [
                    ['label' => '21N Ivory', 'stock' => 15],
                    ['label' => '23N Natural Beige', 'stock' => 18],
                    ['label' => '25W Warm Honey', 'stock' => 12],
                ],
            ],
            [
                'slug' => 'velora-glass-skin-3-step-ritual-set',
                'name' => 'Velora Glass Skin 3-Step Ritual Set',
                'category' => 'gift-travel-sets',
                'brand' => 'velora-botanics',
                'price' => 62.00,
                'compare_at_price' => 74.00,
                'featured' => true,
                'rating' => 4.95,
                'reviews_count' => 27,
                'sales_count' => 74,
                'short_description' => 'Complete daily hydration routine pairing Gel Cleanser, Glow Serum, and Barrier Cream.',
                'description' => 'A curated three-step morning and evening skincare gift box engineered to gently cleanse, replenish moisture, and illuminate your complexion.',
                'variant_key' => 'edition',
                'variants' => [
                    ['label' => 'Standard Box', 'stock' => 16, 'price' => 62.00, 'compare_at_price' => 74.00],
                    ['label' => 'Luxury Gift Wrap', 'stock' => 10, 'price' => 66.00, 'compare_at_price' => 78.00],
                ],
            ],
            [
                'slug' => 'velora-velvet-cloud-lip-tint',
                'name' => 'Velora Velvet Cloud Lip Tint',
                'category' => 'cosmetics',
                'brand' => 'velora-color',
                'price' => 14.50,
                'compare_at_price' => null,
                'featured' => true,
                'rating' => 4.78,
                'reviews_count' => 53,
                'sales_count' => 210,
                'short_description' => 'Soft-blurring matte lip tint infused with rosehip oil for comfortable all-day color.',
                'description' => 'Glides onto lips like whipped silk and sets to a soft-focus velvet finish that stays vibrant through coffee and meals without drying.',
                'variant_key' => 'shade',
                'variants' => [
                    ['label' => '01 Rose Petal', 'stock' => 24],
                    ['label' => '02 Coral Bloom', 'stock' => 20],
                    ['label' => '03 Velvet Berry', 'stock' => 18],
                ],
            ],
            [
                'slug' => 'velora-airy-uv-serum-spf50',
                'name' => 'Velora Airy UV Serum SPF50+ PA++++',
                'category' => 'sun-care-serums',
                'brand' => 'velora-glow',
                'price' => 22.00,
                'compare_at_price' => 26.00,
                'featured' => true,
                'rating' => 4.88,
                'reviews_count' => 47,
                'sales_count' => 190,
                'short_description' => 'Zero-white-cast water-light sun serum with centella and hyaluronic acid.',
                'description' => 'Broad-spectrum UVA/UVB daily sunscreen that feels like an invisible hydrating essence and layers cleanly under makeup.',
                'variant_key' => 'volume',
                'variants' => [
                    ['label' => '40ml', 'stock' => 25, 'price' => 22.00, 'compare_at_price' => 26.00],
                    ['label' => '80ml', 'stock' => 14, 'price' => 34.00, 'compare_at_price' => 40.00],
                ],
            ],
            [
                'slug' => 'velora-hydra-silk-gel-cleanser',
                'name' => 'Velora Hydra-Silk Gel Cleanser',
                'category' => 'skincare',
                'brand' => 'velora-botanics',
                'price' => 16.00,
                'compare_at_price' => null,
                'featured' => true,
                'rating' => 4.75,
                'reviews_count' => 33,
                'sales_count' => 120,
                'short_description' => 'pH-balanced amino acid facial cleanser that removes sunscreen and impurities without tightness.',
                'description' => 'Mild, sulfate-free foaming gel enriched with chamomile water and panthenol to leave sensitive skin calm, clean, and supple.',
                'variant_key' => 'volume',
                'variants' => [
                    ['label' => '100ml', 'stock' => 22, 'price' => 16.00],
                    ['label' => '200ml', 'stock' => 16, 'price' => 24.00],
                ],
            ],
            [
                'slug' => 'velora-camellia-overnight-sleeping-mask',
                'name' => 'Velora Camellia Overnight Sleeping Mask',
                'category' => 'skincare',
                'brand' => 'velora-botanics',
                'price' => 32.00,
                'compare_at_price' => 38.00,
                'featured' => true,
                'rating' => 4.84,
                'reviews_count' => 19,
                'sales_count' => 54,
                'short_description' => 'Deeply nourishing overnight gel-cream mask with Japanese camellia oil and peptides.',
                'description' => 'Seals in nighttime skincare actives while you sleep so you wake up to plump, rested, radiant skin.',
                'variant_key' => 'volume',
                'variants' => [
                    ['label' => '50ml', 'stock' => 16, 'price' => 32.00, 'compare_at_price' => 38.00],
                    ['label' => '100ml', 'stock' => 10, 'price' => 49.00, 'compare_at_price' => 58.00],
                ],
            ],
            [
                'slug' => 'velora-niacinamide-pore-refining-drops',
                'name' => 'Velora Niacinamide Pore Refining Drops',
                'category' => 'sun-care-serums',
                'brand' => 'velora-glow',
                'price' => 26.00,
                'compare_at_price' => null,
                'featured' => true,
                'rating' => 4.76,
                'reviews_count' => 26,
                'sales_count' => 92,
                'short_description' => '10% Niacinamide + Zinc PCA serum to balance excess sebum and visibly tighten pores.',
                'description' => 'Lightweight clarifying drops crafted for humid weather to smooth skin texture and calm blemish-prone areas.',
                'variant_key' => 'volume',
                'variants' => [
                    ['label' => '30ml', 'stock' => 24, 'price' => 26.00],
                    ['label' => '50ml', 'stock' => 14, 'price' => 36.00],
                ],
            ],
            [
                'slug' => 'velora-petal-cream-blush-duo',
                'name' => 'Velora Petal Cream Blush Duo',
                'category' => 'cosmetics',
                'brand' => 'velora-color',
                'price' => 19.00,
                'compare_at_price' => null,
                'featured' => true,
                'rating' => 4.81,
                'reviews_count' => 22,
                'sales_count' => 84,
                'short_description' => 'Buildable cream-to-powder cheek duo that melts effortlessly into bare skin or foundation.',
                'description' => 'Two harmonizing shades in one pocket mirror compact for a natural sun-kissed flush or sculpted rosy glow.',
                'variant_key' => 'shade',
                'variants' => [
                    ['label' => 'Peach Glow', 'stock' => 18],
                    ['label' => 'Soft Pink', 'stock' => 20],
                    ['label' => 'Terracotta', 'stock' => 14],
                ],
            ],
            [
                'slug' => 'velora-feather-curl-mascara',
                'name' => 'Velora Feather Curl Mascara',
                'category' => 'cosmetics',
                'brand' => 'velora-color',
                'price' => 17.50,
                'compare_at_price' => null,
                'featured' => false,
                'rating' => 4.70,
                'reviews_count' => 17,
                'sales_count' => 71,
                'short_description' => 'Smudge-proof tubing mascara that lifts, lengthens, and holds curl all day.',
                'description' => 'Humidity-resistant micro-fiber formula coats every lash cleanly and rinses away effortlessly with warm water.',
                'variant_key' => 'shade',
                'variants' => [
                    ['label' => 'Jet Black', 'stock' => 25],
                    ['label' => 'Espresso Brown', 'stock' => 15],
                ],
            ],
            [
                'slug' => 'velora-discovery-perfume-vial-coffret',
                'name' => 'Velora Discovery Perfume Coffret (4x10ml)',
                'category' => 'perfume',
                'brand' => 'velora-atelier',
                'price' => 39.00,
                'compare_at_price' => 45.00,
                'featured' => true,
                'rating' => 4.89,
                'reviews_count' => 25,
                'sales_count' => 82,
                'short_description' => 'Four 10ml travel spray vials showcasing Velora Atelier’s signature fragrances.',
                'description' => 'Explore floral, amber, white tea, and peony accords in a satin-lined keepsake coffret ideal for travel or gifting.',
                'variant_key' => 'edition',
                'variants' => [
                    ['label' => 'Signature 4-Piece', 'stock' => 18, 'price' => 39.00, 'compare_at_price' => 45.00],
                    ['label' => 'Floral Edition', 'stock' => 14, 'price' => 39.00, 'compare_at_price' => 45.00],
                ],
            ],
            [
                'slug' => 'velora-lip-blush-mini-glow-kit',
                'name' => 'Velora Lip & Blush Mini Glow Kit',
                'category' => 'gift-travel-sets',
                'brand' => 'velora-color',
                'price' => 27.00,
                'compare_at_price' => 32.00,
                'featured' => false,
                'rating' => 4.77,
                'reviews_count' => 16,
                'sales_count' => 59,
                'short_description' => 'Pocket-ready duo pairing Velvet Cloud Lip Tint and Petal Cream Blush.',
                'description' => 'Effortless monochromatic color for cheeks and lips, beautifully boxed for gifting.',
                'variant_key' => 'shade',
                'variants' => [
                    ['label' => 'Pink Duo', 'stock' => 16, 'price' => 27.00, 'compare_at_price' => 32.00],
                    ['label' => 'Coral Duo', 'stock' => 14, 'price' => 27.00, 'compare_at_price' => 32.00],
                ],
            ],
            [
                'slug' => 'velora-hydration-travel-pouch-kit',
                'name' => 'Velora Hydration Travel Pouch Kit',
                'category' => 'gift-travel-sets',
                'brand' => 'velora-botanics',
                'price' => 35.00,
                'compare_at_price' => null,
                'featured' => false,
                'rating' => 4.80,
                'reviews_count' => 15,
                'sales_count' => 49,
                'short_description' => 'Travel-ready 4-piece cleanser, mist, serum, and moisturizer kit inside a frosted pouch.',
                'description' => 'Everything your skin needs for weekend getaways and flights, packed in a reusable water-resistant cosmetic pouch.',
                'variant_key' => 'edition',
                'variants' => [
                    ['label' => '4-Piece Travel Kit', 'stock' => 20],
                ],
            ],
        ];
    }
}
