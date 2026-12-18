<?php

namespace Database\Seeders\Catalog;

use App\Models\Auth\User;
use App\Models\Catalog\Brand;
use App\Models\Catalog\Category;
use App\Models\Catalog\Inventory;
use App\Models\Catalog\Product;
use App\Models\Catalog\ProductAttribute;
use App\Models\Catalog\ProductAttributeValue;
use App\Models\Catalog\ProductImage;
use App\Models\Catalog\ProductVariant;
use App\Models\Catalog\StockMovement;
use App\Models\Customer\Cart;
use App\Models\Customer\CartItem;
use App\Models\Customer\Wishlist;
use App\Models\Customer\WishlistItem;
use App\Support\CatalogCache;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class PerfumeCatalogSeeder extends Seeder
{
    private const IMG_PARFUM = '/storage/images/products/beauty/velora-lumiere-eau-de-parfum.jpg';

    private const IMG_COFFRET = '/storage/images/products/beauty/velora-discovery-perfume-vial-coffret.jpg';

    private const IMG_CAT_PERFUME = '/storage/images/categories/beauty/perfume.jpg';

    private const IMG_CAT_GIFT = '/storage/images/categories/beauty/gift-travel-sets.jpg';

    private const IMG_GALLERY_BOTTLING = '/storage/images/activities/activity-06.jpg';

    private const IMG_GALLERY_SHELF = '/storage/images/activities/activity-03.jpg';

    private const IMG_GALLERY_ESSENCE = '/storage/images/activities/activity-07.jpg';

    private const IMG_GALLERY_AMBER = '/storage/images/activities/activity-09.jpg';

    private const IMG_GALLERY_VELVET = '/storage/images/activities/activity-13.jpg';

    private const IMG_GALLERY_CRYSTAL = '/storage/images/activities/activity-15.jpg';

    public function run(): void
    {
        $adminUserId = User::query()->where('email', 'admin@velorastore.test')->value('id');

        DB::transaction(function () use ($adminUserId): void {
            $now = now();

            // Clean up legacy electronics placeholders if an older CatalogSeeder ran previously.
            Product::query()->where('sku', 'like', 'VELORA-%')->forceDelete();

            $categoryIds = $this->seedCategories();
            $brandIds = $this->seedBrands();
            $this->seedAttributes();

            $definitions = $this->perfumeDefinitions();
            $seededProducts = [];
            $seededVariantsBySku = [];

            foreach ($definitions as $index => $item) {
                $sku = sprintf('VLR-PRF-%04d', $index + 1);
                $variants = $item['variants'];
                $totalStock = array_sum(array_column($variants, 'stock'));
                $costPrice = round($item['price'] * 0.54, 2);

                $product = Product::withTrashed()
                    ->where('sku', $sku)
                    ->orWhere('slug', $item['slug'])
                    ->first() ?? new Product;

                $product->fill([
                    'sku' => $sku,
                    'category_id' => $categoryIds[$item['category']],
                    'brand_id' => $brandIds[$item['brand']],
                    'name' => $item['name'],
                    'slug' => $item['slug'],
                    'short_description' => $item['short_description'],
                    'description' => $item['description'],
                    'price' => number_format($item['price'], 2, '.', ''),
                    'compare_at_price' => $item['compare_at_price'] !== null
                        ? number_format($item['compare_at_price'], 2, '.', '')
                        : null,
                    'cost_price' => number_format($costPrice, 2, '.', ''),
                    'stock_quantity' => $totalStock,
                    'track_inventory' => true,
                    'is_active' => true,
                    'is_featured' => $item['featured'],
                    'average_rating' => number_format($item['rating'], 2, '.', ''),
                    'reviews_count' => 0,
                    'sales_count' => 0,
                    'meta_title' => $item['name'].' | Velora Perfume',
                    'meta_description' => $item['short_description'],
                    'published_at' => $now->copy()->subDays(90)->addHours($index * 6),
                    'deleted_at' => null,
                ]);
                $product->save();

                $seededProducts[$item['slug']] = $product;

                $this->syncProductImages($product, $item['images']);

                $oldVariantIds = ProductVariant::withTrashed()
                    ->where('product_id', $product->id)
                    ->where('sku', 'not like', $sku.'-%')
                    ->pluck('id');
                if ($oldVariantIds->isNotEmpty()) {
                    Inventory::query()->whereIn('product_variant_id', $oldVariantIds)->delete();
                    ProductVariant::withTrashed()->whereIn('id', $oldVariantIds)->forceDelete();
                }

                foreach ($variants as $vIndex => $variantData) {
                    $variantSku = sprintf('%s-V%d', $sku, $vIndex + 1);
                    $variantPrice = $variantData['price'] ?? $item['price'];
                    $variantCompare = $variantData['compare_at_price'] ?? $item['compare_at_price'];

                    $variant = ProductVariant::withTrashed()
                        ->where('sku', $variantSku)
                        ->first() ?? new ProductVariant;

                    $variant->fill([
                        'sku' => $variantSku,
                        'product_id' => $product->id,
                        'name' => $variantData['label'],
                        'price' => number_format($variantPrice, 2, '.', ''),
                        'compare_at_price' => $variantCompare !== null
                            ? number_format($variantCompare, 2, '.', '')
                            : null,
                        'stock_quantity' => $variantData['stock'],
                        'is_active' => true,
                        'attribute_data' => [
                            'volume' => $variantData['label'],
                            'concentration' => $item['concentration'],
                            'scent_family' => $item['scent_family'],
                            'audience' => $item['audience'],
                        ],
                        'deleted_at' => null,
                    ]);
                    $variant->save();

                    $seededVariantsBySku[$variantSku] = $variant;

                    $inventory = Inventory::query()->updateOrCreate(
                        [
                            'product_id' => $product->id,
                            'product_variant_id' => $variant->id,
                        ],
                        [
                            'quantity' => $variantData['stock'],
                            'reserved_quantity' => 0,
                            'low_stock_threshold' => 5,
                            'warehouse' => 'Phnom Penh Main',
                        ]
                    );

                    $hasInitialMovement = StockMovement::query()
                        ->where('inventory_id', $inventory->id)
                        ->where('type', 'stock_in')
                        ->exists();

                    if (! $hasInitialMovement && $variantData['stock'] > 0) {
                        StockMovement::query()->create([
                            'inventory_id' => $inventory->id,
                            'product_id' => $product->id,
                            'product_variant_id' => $variant->id,
                            'user_id' => $adminUserId,
                            'type' => 'stock_in',
                            'quantity_before' => 0,
                            'quantity_delta' => $variantData['stock'],
                            'quantity_after' => $variantData['stock'],
                            'reason' => 'Initial perfume boutique stock allocation',
                            'meta' => [
                                'warehouse' => 'Phnom Penh Main',
                            ],
                        ]);
                    }
                }
            }

            $this->seedCustomerWishlistsAndCarts($seededProducts, $seededVariantsBySku);
        });

        CatalogCache::bust();
    }

    /**
     * @return array<string, int>
     */
    private function seedCategories(): array
    {
        $perfumeRoot = Category::withTrashed()->where('slug', 'perfume')->first() ?? new Category;
        $perfumeRoot->fill([
            'slug' => 'perfume',
            'parent_id' => null,
            'name' => 'Perfume',
            'description' => 'Signature fragrances, artisanal extraits, and everyday Eau de Parfum.',
            'image' => self::IMG_CAT_PERFUME,
            'is_active' => true,
            'sort_order' => 1,
            'meta_title' => 'Perfumes | Velora Perfume & Beauty',
            'meta_description' => 'Explore curated Eau de Parfum, Eau de Toilette, and Cambodian Oud collections.',
            'deleted_at' => null,
        ]);
        $perfumeRoot->save();

        $categories = [
            'eau-de-parfum' => [
                'parent_id' => $perfumeRoot->id,
                'name' => 'Eau de Parfum',
                'description' => 'Rich 15–20% fragrance concentrations crafted for 8+ hour wear.',
                'image' => self::IMG_PARFUM,
                'sort_order' => 2,
            ],
            'eau-de-toilette' => [
                'parent_id' => $perfumeRoot->id,
                'name' => 'Eau de Toilette',
                'description' => 'Bright citrus, white tea, and airy daytime fragrances for tropical weather.',
                'image' => self::IMG_GALLERY_CRYSTAL,
                'sort_order' => 3,
            ],
            'extrait-oud' => [
                'parent_id' => $perfumeRoot->id,
                'name' => 'Extrait & Oud',
                'description' => 'High-concentration Cambodian oud, resinous amber, and smoky evening extraits.',
                'image' => self::IMG_GALLERY_AMBER,
                'sort_order' => 4,
            ],
            'body-mist-hair-perfume' => [
                'parent_id' => null,
                'name' => 'Body Mist & Hair Perfume',
                'description' => 'Alcohol-gentle body sprays and silk hair mists for light fragrance layering.',
                'image' => self::IMG_GALLERY_ESSENCE,
                'sort_order' => 5,
            ],
            'gift-travel-sets' => [
                'parent_id' => null,
                'name' => 'Gift & Discovery Sets',
                'description' => 'Discovery vial coffrets, travel atomizers, and velvet gift boxes.',
                'image' => self::IMG_CAT_GIFT,
                'sort_order' => 6,
            ],
        ];

        $ids = ['perfume' => $perfumeRoot->id];

        foreach ($categories as $slug => $meta) {
            $category = Category::withTrashed()->where('slug', $slug)->first() ?? new Category;
            $category->fill([
                'slug' => $slug,
                'parent_id' => $meta['parent_id'],
                'name' => $meta['name'],
                'description' => $meta['description'],
                'image' => $meta['image'],
                'is_active' => true,
                'sort_order' => $meta['sort_order'],
                'meta_title' => $meta['name'].' | Velora Perfume',
                'meta_description' => $meta['description'],
                'deleted_at' => null,
            ]);
            $category->save();
            $ids[$slug] = $category->id;
        }

        return $ids;
    }

    /**
     * @return array<string, int>
     */
    private function seedBrands(): array
    {
        $brands = [
            'velora-atelier' => [
                'name' => 'Velora Atelier',
                'description' => 'Signature fragrance house blending fine French perfumery with Southeast Asian botanicals.',
                'logo_url' => self::IMG_PARFUM,
                'sort_order' => 1,
            ],
            'maison-lumiere' => [
                'name' => 'Maison Lumière',
                'description' => 'Luminous floral, iris, and white musk Eau de Parfum.',
                'logo_url' => self::IMG_GALLERY_CRYSTAL,
                'sort_order' => 2,
            ],
            'khmer-oud' => [
                'name' => 'Khmér Oud',
                'description' => 'Artisanal agarwood, Cardamom Mountains cedar, and golden amber extraits.',
                'logo_url' => self::IMG_GALLERY_AMBER,
                'sort_order' => 3,
            ],
            'botanica-mist' => [
                'name' => 'Botanica Mist',
                'description' => 'Refreshing daily body mists, hair perfumes, and botanical colognes.',
                'logo_url' => self::IMG_GALLERY_ESSENCE,
                'sort_order' => 4,
            ],
            'noir-ambre' => [
                'name' => 'Noir & Ambre',
                'description' => 'Sensual evening scents crafted with spiced vanilla, suede, and sandalwood.',
                'logo_url' => self::IMG_GALLERY_VELVET,
                'sort_order' => 5,
            ],
            'aqua-botanique' => [
                'name' => 'Aqua Botanique',
                'description' => 'Crisp bergamot, neroli, and ocean-breeze Eau de Toilette.',
                'logo_url' => self::IMG_GALLERY_SHELF,
                'sort_order' => 6,
            ],
        ];

        $ids = [];
        foreach ($brands as $slug => $meta) {
            $brand = Brand::withTrashed()
                ->where('slug', $slug)
                ->orWhere('name', $meta['name'])
                ->first() ?? new Brand;
            $brand->fill([
                'slug' => $slug,
                'name' => $meta['name'],
                'description' => $meta['description'],
                'logo_url' => $meta['logo_url'],
                'sort_order' => $meta['sort_order'],
                'is_active' => true,
                'deleted_at' => null,
            ]);
            $brand->save();
            $ids[$slug] = $brand->id;
        }

        return $ids;
    }

    private function seedAttributes(): void
    {
        $attributes = [
            'volume' => [
                'name' => 'Volume',
                'values' => ['10ml Travel', '30ml', '50ml', '100ml', '150ml Mist', 'Gift Box'],
            ],
            'concentration' => [
                'name' => 'Concentration',
                'values' => ['Extrait de Parfum', 'Eau de Parfum', 'Eau de Toilette', 'Body & Hair Mist'],
            ],
            'scent-family' => [
                'name' => 'Scent Family',
                'values' => ['Floral & Musk', 'Woody & Oud', 'Fresh & Citrus', 'Amber & Vanilla', 'Spicy & Leather'],
            ],
            'audience' => [
                'name' => 'Audience',
                'values' => ['Women', 'Men', 'Unisex'],
            ],
        ];

        foreach ($attributes as $slug => $meta) {
            $attribute = ProductAttribute::query()->updateOrCreate(
                ['slug' => $slug],
                ['name' => $meta['name']]
            );

            foreach ($meta['values'] as $value) {
                ProductAttributeValue::query()->firstOrCreate([
                    'product_attribute_id' => $attribute->id,
                    'value' => $value,
                ]);
            }
        }
    }

    /**
     * @param  list<string>  $imagePaths
     */
    private function syncProductImages(Product $product, array $imagePaths): void
    {
        ProductImage::query()->where('product_id', $product->id)->delete();

        $now = now();
        $rows = [];
        foreach (array_values($imagePaths) as $sortOrder => $path) {
            $rows[] = [
                'product_id' => $product->id,
                'path' => $path,
                'url' => $path,
                'alt_text' => $product->name,
                'sort_order' => $sortOrder,
                'is_primary' => $sortOrder === 0,
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        ProductImage::query()->insert($rows);
    }

    /**
     * @param  array<string, Product>  $products
     * @param  array<string, ProductVariant>  $variantsBySku
     */
    private function seedCustomerWishlistsAndCarts(array $products, array $variantsBySku): void
    {
        $demoCustomer = User::query()->where('email', 'customer@velorastore.test')->first();
        $sopheaCustomer = User::query()->where('email', 'sophea.meas@velorastore.test')->first();

        if ($demoCustomer) {
            $wishlist = Wishlist::query()->firstOrCreate([
                'user_id' => $demoCustomer->id,
                'name' => 'Default',
            ]);

            foreach (['VLR-PRF-0001-V2', 'VLR-PRF-0005-V2', 'VLR-PRF-0021-V1'] as $variantSku) {
                $variant = $variantsBySku[$variantSku] ?? null;
                if (! $variant) {
                    continue;
                }
                WishlistItem::query()->firstOrCreate([
                    'wishlist_id' => $wishlist->id,
                    'product_id' => $variant->product_id,
                    'product_variant_id' => $variant->id,
                ]);
            }

            $cart = Cart::query()->updateOrCreate(
                ['user_id' => $demoCustomer->id],
                ['currency' => 'USD']
            );
            $cartVariant = $variantsBySku['VLR-PRF-0002-V2'] ?? null;
            if ($cartVariant) {
                CartItem::query()->updateOrCreate(
                    [
                        'cart_id' => $cart->id,
                        'product_id' => $cartVariant->product_id,
                        'product_variant_id' => $cartVariant->id,
                    ],
                    [
                        'quantity' => 1,
                        'unit_price' => $cartVariant->price,
                    ]
                );
            }
        }

        if ($sopheaCustomer) {
            $cart = Cart::query()->updateOrCreate(
                ['user_id' => $sopheaCustomer->id],
                ['currency' => 'USD']
            );
            $cartVariant = $variantsBySku['VLR-PRF-0009-V2'] ?? null;
            if ($cartVariant) {
                CartItem::query()->updateOrCreate(
                    [
                        'cart_id' => $cart->id,
                        'product_id' => $cartVariant->product_id,
                        'product_variant_id' => $cartVariant->id,
                    ],
                    [
                        'quantity' => 1,
                        'unit_price' => $cartVariant->price,
                    ]
                );
            }
        }
    }

    /**
     * @return list<array{
     *   slug: string,
     *   name: string,
     *   category: string,
     *   brand: string,
     *   concentration: string,
     *   scent_family: string,
     *   audience: string,
     *   price: float,
     *   compare_at_price: ?float,
     *   featured: bool,
     *   rating: float,
     *   short_description: string,
     *   description: string,
     *   images: list<string>,
     *   variants: list<array{label: string, stock: int, price?: float, compare_at_price?: ?float}>
     * }>
     */
    private function perfumeDefinitions(): array
    {
        return [
            [
                'slug' => 'velora-lumiere-eau-de-parfum',
                'name' => 'Velora Lumière Eau de Parfum',
                'category' => 'eau-de-parfum',
                'brand' => 'velora-atelier',
                'concentration' => 'Eau de Parfum',
                'scent_family' => 'Floral & Musk',
                'audience' => 'Women',
                'price' => 58.00,
                'compare_at_price' => 68.00,
                'featured' => true,
                'rating' => 4.90,
                'short_description' => 'Pear blossom, white jasmine, damascena rose, and warm cashmere wood.',
                'description' => 'Top: Crisp Pear & Bergamot. Heart: White Jasmine & Damascena Rose. Base: Cashmere Wood & Clean Musk. Crafted for effortless all-day elegance in warm climates.',
                'images' => [self::IMG_PARFUM, self::IMG_GALLERY_CRYSTAL, self::IMG_GALLERY_SHELF],
                'variants' => [
                    ['label' => '30ml', 'stock' => 16, 'price' => 42.00, 'compare_at_price' => 48.00],
                    ['label' => '50ml', 'stock' => 22, 'price' => 58.00, 'compare_at_price' => 68.00],
                    ['label' => '100ml', 'stock' => 12, 'price' => 84.00, 'compare_at_price' => 96.00],
                ],
            ],
            [
                'slug' => 'maison-lumiere-rose-de-mai-edp',
                'name' => 'Rose de Mai Silk Eau de Parfum',
                'category' => 'eau-de-parfum',
                'brand' => 'maison-lumiere',
                'concentration' => 'Eau de Parfum',
                'scent_family' => 'Floral & Musk',
                'audience' => 'Women',
                'price' => 64.00,
                'compare_at_price' => 75.00,
                'featured' => true,
                'rating' => 4.85,
                'short_description' => 'Dewy May rose petals layered over pink pepper, peony, and white musk.',
                'description' => 'Top: Pink Pepper & Lychee. Heart: Grasse Rose de Mai & Peony. Base: Cedarwood & Powdery White Musk. Softly radiant from morning office hours to dinner.',
                'images' => [self::IMG_CAT_PERFUME, self::IMG_PARFUM],
                'variants' => [
                    ['label' => '30ml', 'stock' => 14, 'price' => 46.00, 'compare_at_price' => 54.00],
                    ['label' => '50ml', 'stock' => 18, 'price' => 64.00, 'compare_at_price' => 75.00],
                    ['label' => '100ml', 'stock' => 9, 'price' => 92.00, 'compare_at_price' => 105.00],
                ],
            ],
            [
                'slug' => 'velora-jasmine-blanc-edp',
                'name' => 'Jasmine Blanc Nectar Eau de Parfum',
                'category' => 'eau-de-parfum',
                'brand' => 'velora-atelier',
                'concentration' => 'Eau de Parfum',
                'scent_family' => 'Floral & Musk',
                'audience' => 'Women',
                'price' => 56.00,
                'compare_at_price' => null,
                'featured' => true,
                'rating' => 4.82,
                'short_description' => 'Fresh Cambodian night-blooming jasmine wrapped in mandarin zest and sandalwood.',
                'description' => 'Top: Green Mandarin & Neroli. Heart: Sambac Jasmine & Orange Blossom. Base: Creamy Sandalwood & Skin Musk.',
                'images' => [self::IMG_GALLERY_CRYSTAL, self::IMG_PARFUM],
                'variants' => [
                    ['label' => '30ml', 'stock' => 15, 'price' => 40.00],
                    ['label' => '50ml', 'stock' => 20, 'price' => 56.00],
                    ['label' => '100ml', 'stock' => 4, 'price' => 82.00],
                ],
            ],
            [
                'slug' => 'noir-ambre-vanilla-velours-edp',
                'name' => 'Vanilla Velours Noir Eau de Parfum',
                'category' => 'eau-de-parfum',
                'brand' => 'noir-ambre',
                'concentration' => 'Eau de Parfum',
                'scent_family' => 'Amber & Vanilla',
                'audience' => 'Unisex',
                'price' => 68.00,
                'compare_at_price' => 78.00,
                'featured' => true,
                'rating' => 4.92,
                'short_description' => 'Madagascar bourbon vanilla, roasted tonka bean, cardamom, and ambergris.',
                'description' => 'Top: Cardamom & Saffron Mist. Heart: Orchid & Roasted Tonka. Base: Warm Bourbon Vanilla, Labdanum & Amber. Smooth, addictive evening signature.',
                'images' => [self::IMG_GALLERY_AMBER, self::IMG_GALLERY_VELVET],
                'variants' => [
                    ['label' => '50ml', 'stock' => 18, 'price' => 68.00, 'compare_at_price' => 78.00],
                    ['label' => '100ml', 'stock' => 11, 'price' => 98.00, 'compare_at_price' => 112.00],
                ],
            ],
            [
                'slug' => 'noir-ambre-santal-dore-edp',
                'name' => 'Santal Doré Eau de Parfum',
                'category' => 'eau-de-parfum',
                'brand' => 'noir-ambre',
                'concentration' => 'Eau de Parfum',
                'scent_family' => 'Woody & Oud',
                'audience' => 'Unisex',
                'price' => 72.00,
                'compare_at_price' => null,
                'featured' => false,
                'rating' => 4.79,
                'short_description' => 'Creamy Mysore sandalwood, violet leaf, cardamom, and dry cedar.',
                'description' => 'Top: Violet Leaf & Cardamom. Heart: Iris Butter & Papyrus. Base: Velvet Sandalwood & Dry Cedarwood.',
                'images' => [self::IMG_GALLERY_SHELF, self::IMG_GALLERY_AMBER],
                'variants' => [
                    ['label' => '50ml', 'stock' => 15, 'price' => 72.00],
                    ['label' => '100ml', 'stock' => 3, 'price' => 104.00],
                ],
            ],
            [
                'slug' => 'maison-lumiere-iris-cachemire-edp',
                'name' => 'Iris Cachemire Eau de Parfum',
                'category' => 'eau-de-parfum',
                'brand' => 'maison-lumiere',
                'concentration' => 'Eau de Parfum',
                'scent_family' => 'Floral & Musk',
                'audience' => 'Women',
                'price' => 62.00,
                'compare_at_price' => 70.00,
                'featured' => false,
                'rating' => 4.74,
                'short_description' => 'Powdery Florentine iris, heliotrope, white almond, and clean cashmere.',
                'description' => 'Top: White Tea & Ambrette. Heart: Orris Butter & Heliotrope. Base: Cashmere Musk & Tonka.',
                'images' => [self::IMG_GALLERY_ESSENCE, self::IMG_CAT_PERFUME],
                'variants' => [
                    ['label' => '30ml', 'stock' => 12, 'price' => 44.00, 'compare_at_price' => 50.00],
                    ['label' => '50ml', 'stock' => 16, 'price' => 62.00, 'compare_at_price' => 70.00],
                ],
            ],
            [
                'slug' => 'khmer-oud-koh-kong-royal-extrait',
                'name' => 'Koh Kong Royal Oud Extrait',
                'category' => 'extrait-oud',
                'brand' => 'khmer-oud',
                'concentration' => 'Extrait de Parfum',
                'scent_family' => 'Woody & Oud',
                'audience' => 'Unisex',
                'price' => 128.00,
                'compare_at_price' => 148.00,
                'featured' => true,
                'rating' => 4.96,
                'short_description' => 'Aged Cambodian agarwood, saffron threads, black rose, and golden benzoin.',
                'description' => 'Top: Saffron & Pink Pepper. Heart: Black Rose & Incense. Base: Pure Koh Kong Agarwood, Benzoin & Dark Amber. 30% Extrait concentration lasting 12+ hours.',
                'images' => [self::IMG_GALLERY_AMBER, self::IMG_GALLERY_BOTTLING],
                'variants' => [
                    ['label' => '30ml', 'stock' => 8, 'price' => 88.00, 'compare_at_price' => 98.00],
                    ['label' => '50ml', 'stock' => 10, 'price' => 128.00, 'compare_at_price' => 148.00],
                    ['label' => '100ml', 'stock' => 2, 'price' => 195.00, 'compare_at_price' => 220.00],
                ],
            ],
            [
                'slug' => 'khmer-oud-cardamom-amber-extrait',
                'name' => 'Cardamom & Amber Extrait',
                'category' => 'extrait-oud',
                'brand' => 'khmer-oud',
                'concentration' => 'Extrait de Parfum',
                'scent_family' => 'Amber & Vanilla',
                'audience' => 'Men',
                'price' => 112.00,
                'compare_at_price' => null,
                'featured' => true,
                'rating' => 4.88,
                'short_description' => 'Spiced green cardamom, smoked labdanum, Cambodian oud, and honeyed resin.',
                'description' => 'Top: Black Cardamom & Nutmeg. Heart: Smoked Labdanum & Myrrh. Base: Aged Agarwood, Amber & Madagascar Vanilla.',
                'images' => [self::IMG_GALLERY_BOTTLING, self::IMG_GALLERY_AMBER],
                'variants' => [
                    ['label' => '50ml', 'stock' => 12, 'price' => 112.00],
                    ['label' => '100ml', 'stock' => 6, 'price' => 168.00],
                ],
            ],
            [
                'slug' => 'noir-ambre-cuir-imperial-extrait',
                'name' => 'Cuir Impérial Extrait de Parfum',
                'category' => 'extrait-oud',
                'brand' => 'noir-ambre',
                'concentration' => 'Extrait de Parfum',
                'scent_family' => 'Spicy & Leather',
                'audience' => 'Men',
                'price' => 118.00,
                'compare_at_price' => 135.00,
                'featured' => false,
                'rating' => 4.84,
                'short_description' => 'Supple Italian suede, black plum, birch wood, and warm patchouli.',
                'description' => 'Top: Black Plum & Bergamot. Heart: Suede Leather & Geranium. Base: Smoked Birch, Patchouli & Amberwood.',
                'images' => [self::IMG_GALLERY_VELVET, self::IMG_GALLERY_SHELF],
                'variants' => [
                    ['label' => '50ml', 'stock' => 14, 'price' => 118.00, 'compare_at_price' => 135.00],
                    ['label' => '100ml', 'stock' => 0, 'price' => 172.00, 'compare_at_price' => 195.00],
                ],
            ],
            [
                'slug' => 'velora-atelier-oud-rose-velvet',
                'name' => 'Oud Rose Velvet Extrait',
                'category' => 'extrait-oud',
                'brand' => 'velora-atelier',
                'concentration' => 'Extrait de Parfum',
                'scent_family' => 'Woody & Oud',
                'audience' => 'Unisex',
                'price' => 105.00,
                'compare_at_price' => 120.00,
                'featured' => true,
                'rating' => 4.91,
                'short_description' => 'Velvet Turkish rose intertwined with smooth oud wood and praline.',
                'description' => 'Top: Clove Bud & Raspberry. Heart: Velvet Turkish Rose. Base: Smooth Oud, Praline & Sandalwood.',
                'images' => [self::IMG_PARFUM, self::IMG_GALLERY_VELVET],
                'variants' => [
                    ['label' => '50ml', 'stock' => 14, 'price' => 105.00, 'compare_at_price' => 120.00],
                    ['label' => '100ml', 'stock' => 7, 'price' => 154.00, 'compare_at_price' => 176.00],
                ],
            ],
            [
                'slug' => 'aqua-botanique-bergamot-soleil-edt',
                'name' => 'Bergamot Soleil Eau de Toilette',
                'category' => 'eau-de-toilette',
                'brand' => 'aqua-botanique',
                'concentration' => 'Eau de Toilette',
                'scent_family' => 'Fresh & Citrus',
                'audience' => 'Unisex',
                'price' => 44.00,
                'compare_at_price' => 52.00,
                'featured' => true,
                'rating' => 4.80,
                'short_description' => 'Sparkling Calabrian bergamot, crushed mint, neroli, and clean vetiver.',
                'description' => 'Top: Calabrian Bergamot & Lemon Verbena. Heart: Neroli & Crushed Mint. Base: Haitian Vetiver & White Cedar. Built to refresh in humid afternoons.',
                'images' => [self::IMG_GALLERY_CRYSTAL, self::IMG_CAT_PERFUME],
                'variants' => [
                    ['label' => '50ml', 'stock' => 24, 'price' => 44.00, 'compare_at_price' => 52.00],
                    ['label' => '100ml', 'stock' => 18, 'price' => 64.00, 'compare_at_price' => 74.00],
                ],
            ],
            [
                'slug' => 'aqua-botanique-ocean-vetiver-edt',
                'name' => 'Ocean Vetiver Eau de Toilette',
                'category' => 'eau-de-toilette',
                'brand' => 'aqua-botanique',
                'concentration' => 'Eau de Toilette',
                'scent_family' => 'Fresh & Citrus',
                'audience' => 'Men',
                'price' => 48.00,
                'compare_at_price' => null,
                'featured' => true,
                'rating' => 4.78,
                'short_description' => 'Sea salt breeze, grapefruit zest, rosemary, and driftwood vetiver.',
                'description' => 'Top: Pink Grapefruit & Sea Salt. Heart: Rosemary & Lavender. Base: Driftwood, Ambergris & Clean Vetiver.',
                'images' => [self::IMG_GALLERY_SHELF, self::IMG_GALLERY_CRYSTAL],
                'variants' => [
                    ['label' => '50ml', 'stock' => 19, 'price' => 48.00],
                    ['label' => '100ml', 'stock' => 15, 'price' => 68.00],
                ],
            ],
            [
                'slug' => 'botanica-mist-white-tea-zen-edt',
                'name' => 'White Tea Zen Eau de Toilette',
                'category' => 'eau-de-toilette',
                'brand' => 'botanica-mist',
                'concentration' => 'Eau de Toilette',
                'scent_family' => 'Fresh & Citrus',
                'audience' => 'Unisex',
                'price' => 42.00,
                'compare_at_price' => 48.00,
                'featured' => false,
                'rating' => 4.76,
                'short_description' => 'Steamed white tea leaves, osmanthus blossom, bamboo, and soft musk.',
                'description' => 'Top: White Tea & Yuzu. Heart: Osmanthus & Green Bamboo. Base: Blonde Woods & Pure Musk.',
                'images' => [self::IMG_GALLERY_ESSENCE, self::IMG_GALLERY_CRYSTAL],
                'variants' => [
                    ['label' => '50ml', 'stock' => 20, 'price' => 42.00, 'compare_at_price' => 48.00],
                    ['label' => '100ml', 'stock' => 14, 'price' => 60.00, 'compare_at_price' => 68.00],
                ],
            ],
            [
                'slug' => 'maison-lumiere-peony-blush-edt',
                'name' => 'Peony Blush Eau de Toilette',
                'category' => 'eau-de-toilette',
                'brand' => 'maison-lumiere',
                'concentration' => 'Eau de Toilette',
                'scent_family' => 'Floral & Musk',
                'audience' => 'Women',
                'price' => 46.00,
                'compare_at_price' => null,
                'featured' => false,
                'rating' => 4.72,
                'short_description' => 'Crisp red apple, blooming pink peony, freesia, and soft suede.',
                'description' => 'Top: Red Apple & Mandarin. Heart: Pink Peony & Freesia. Base: Soft Suede & White Cedar.',
                'images' => [self::IMG_CAT_PERFUME, self::IMG_GALLERY_ESSENCE],
                'variants' => [
                    ['label' => '50ml', 'stock' => 17, 'price' => 46.00],
                    ['label' => '100ml', 'stock' => 3, 'price' => 66.00],
                ],
            ],
            [
                'slug' => 'aqua-botanique-cedar-rain-edt',
                'name' => 'Cedar Rain Eau de Toilette',
                'category' => 'eau-de-toilette',
                'brand' => 'aqua-botanique',
                'concentration' => 'Eau de Toilette',
                'scent_family' => 'Woody & Oud',
                'audience' => 'Men',
                'price' => 52.00,
                'compare_at_price' => 60.00,
                'featured' => false,
                'rating' => 4.81,
                'short_description' => 'Rain-washed juniper berry, cypress, sage, and Atlas cedarwood.',
                'description' => 'Top: Juniper Berry & Lime. Heart: Clary Sage & Cypress. Base: Atlas Cedarwood & Oakmoss.',
                'images' => [self::IMG_GALLERY_BOTTLING, self::IMG_GALLERY_SHELF],
                'variants' => [
                    ['label' => '50ml', 'stock' => 15, 'price' => 52.00, 'compare_at_price' => 60.00],
                    ['label' => '100ml', 'stock' => 10, 'price' => 74.00, 'compare_at_price' => 84.00],
                ],
            ],
            [
                'slug' => 'botanica-mist-lotus-dew-body-mist',
                'name' => 'Lotus Dew Body & Hair Mist',
                'category' => 'body-mist-hair-perfume',
                'brand' => 'botanica-mist',
                'concentration' => 'Body & Hair Mist',
                'scent_family' => 'Fresh & Citrus',
                'audience' => 'Women',
                'price' => 19.00,
                'compare_at_price' => 24.00,
                'featured' => true,
                'rating' => 4.79,
                'short_description' => 'Sacred white lotus, cucumber water, and aloe-infused hydrating mist.',
                'description' => 'Alcohol-gentle hydrating fragrance mist safe for skin and hair. Top: Cucumber & Dewy Pear. Heart: White Lotus. Base: Clean Cotton Musk.',
                'images' => [self::IMG_GALLERY_ESSENCE, self::IMG_CAT_PERFUME],
                'variants' => [
                    ['label' => '100ml', 'stock' => 30, 'price' => 19.00, 'compare_at_price' => 24.00],
                    ['label' => '150ml Mist', 'stock' => 22, 'price' => 26.00, 'compare_at_price' => 32.00],
                ],
            ],
            [
                'slug' => 'botanica-mist-peach-blossom-hair-perfume',
                'name' => 'Peach Blossom Silk Hair Perfume',
                'category' => 'body-mist-hair-perfume',
                'brand' => 'botanica-mist',
                'concentration' => 'Body & Hair Mist',
                'scent_family' => 'Floral & Musk',
                'audience' => 'Women',
                'price' => 22.00,
                'compare_at_price' => null,
                'featured' => false,
                'rating' => 4.83,
                'short_description' => 'Velvet white peach, magnolia petal, and silk amino hair shine.',
                'description' => 'Leaves hair softly scented and frizz-free without drying alcohol. Notes of White Peach, Magnolia, and Sheer Amber.',
                'images' => [self::IMG_CAT_PERFUME, self::IMG_GALLERY_ESSENCE],
                'variants' => [
                    ['label' => '50ml', 'stock' => 26, 'price' => 22.00],
                    ['label' => '100ml', 'stock' => 18, 'price' => 32.00],
                ],
            ],
            [
                'slug' => 'velora-atelier-amber-cloud-body-mist',
                'name' => 'Amber Cloud Shimmer Body Mist',
                'category' => 'body-mist-hair-perfume',
                'brand' => 'velora-atelier',
                'concentration' => 'Body & Hair Mist',
                'scent_family' => 'Amber & Vanilla',
                'audience' => 'Women',
                'price' => 24.00,
                'compare_at_price' => 28.00,
                'featured' => false,
                'rating' => 4.75,
                'short_description' => 'Toasted coconut, warm vanilla sugar, and golden amber mist.',
                'description' => 'Layerable everyday gourmand mist that pairs smoothly under Vanilla Velours Noir EDP.',
                'images' => [self::IMG_GALLERY_AMBER, self::IMG_PARFUM],
                'variants' => [
                    ['label' => '150ml Mist', 'stock' => 24, 'price' => 24.00, 'compare_at_price' => 28.00],
                ],
            ],
            [
                'slug' => 'botanica-mist-citrus-verbena-refresh',
                'name' => 'Citrus Verbena Refreshing Mist',
                'category' => 'body-mist-hair-perfume',
                'brand' => 'botanica-mist',
                'concentration' => 'Body & Hair Mist',
                'scent_family' => 'Fresh & Citrus',
                'audience' => 'Unisex',
                'price' => 18.00,
                'compare_at_price' => null,
                'featured' => false,
                'rating' => 4.68,
                'short_description' => 'Zesty lime leaf, lemon verbena, and cooling eucalyptus.',
                'description' => 'Instant post-gym or midday commute refresher with crisp botanical citrus oils.',
                'images' => [self::IMG_GALLERY_CRYSTAL, self::IMG_GALLERY_ESSENCE],
                'variants' => [
                    ['label' => '150ml Mist', 'stock' => 0, 'price' => 18.00],
                    ['label' => '100ml', 'stock' => 16, 'price' => 14.00],
                ],
            ],
            [
                'slug' => 'maison-lumiere-velvet-musk-hair-mist',
                'name' => 'Velvet Musk Hair & Linen Mist',
                'category' => 'body-mist-hair-perfume',
                'brand' => 'maison-lumiere',
                'concentration' => 'Body & Hair Mist',
                'scent_family' => 'Floral & Musk',
                'audience' => 'Unisex',
                'price' => 25.00,
                'compare_at_price' => 30.00,
                'featured' => false,
                'rating' => 4.77,
                'short_description' => 'Clean cotton blossom, iris milk, and warm skin musk.',
                'description' => 'Multi-purpose fine mist crafted for hair, scarves, and evening layering.',
                'images' => [self::IMG_GALLERY_SHELF, self::IMG_CAT_PERFUME],
                'variants' => [
                    ['label' => '100ml', 'stock' => 19, 'price' => 25.00, 'compare_at_price' => 30.00],
                ],
            ],
            [
                'slug' => 'velora-discovery-perfume-vial-coffret',
                'name' => 'Velora Discovery Perfume Coffret (4x10ml)',
                'category' => 'gift-travel-sets',
                'brand' => 'velora-atelier',
                'concentration' => 'Eau de Parfum',
                'scent_family' => 'Floral & Musk',
                'audience' => 'Unisex',
                'price' => 39.00,
                'compare_at_price' => 45.00,
                'featured' => true,
                'rating' => 4.93,
                'short_description' => 'Four 10ml travel spray vials showcasing Velora Atelier’s bestselling fragrances.',
                'description' => 'Includes Velora Lumière, Jasmine Blanc, Vanilla Velours, and Oud Rose Velvet in a satin-lined gift coffret.',
                'images' => [self::IMG_COFFRET, self::IMG_CAT_GIFT, self::IMG_GALLERY_VELVET],
                'variants' => [
                    ['label' => 'Signature 4x10ml', 'stock' => 24, 'price' => 39.00, 'compare_at_price' => 45.00],
                    ['label' => 'Luxury Gift Box', 'stock' => 14, 'price' => 44.00, 'compare_at_price' => 52.00],
                ],
            ],
            [
                'slug' => 'khmer-oud-heritage-coffret',
                'name' => 'Khmér Oud Heritage Gift Set (3x15ml)',
                'category' => 'gift-travel-sets',
                'brand' => 'khmer-oud',
                'concentration' => 'Extrait de Parfum',
                'scent_family' => 'Woody & Oud',
                'audience' => 'Unisex',
                'price' => 96.00,
                'compare_at_price' => 115.00,
                'featured' => true,
                'rating' => 4.95,
                'short_description' => 'Three travel extraits celebrating Cambodian oud, amber, and spiced leather.',
                'description' => 'Includes Koh Kong Royal Oud, Cardamom & Amber, and Cuir Impérial in a dark velvet presentation box.',
                'images' => [self::IMG_GALLERY_VELVET, self::IMG_COFFRET],
                'variants' => [
                    ['label' => '3x15ml Gift Box', 'stock' => 11, 'price' => 96.00, 'compare_at_price' => 115.00],
                ],
            ],
            [
                'slug' => 'velora-his-hers-signature-duo',
                'name' => 'Velora His & Hers Signature Duo (2x50ml)',
                'category' => 'gift-travel-sets',
                'brand' => 'velora-atelier',
                'concentration' => 'Eau de Parfum',
                'scent_family' => 'Floral & Musk',
                'audience' => 'Unisex',
                'price' => 94.00,
                'compare_at_price' => 112.00,
                'featured' => true,
                'rating' => 4.89,
                'short_description' => 'Couples fragrance gift set pairing Velora Lumière EDP and Ocean Vetiver.',
                'description' => 'Two full 50ml glass flacons presented with complimentary ribbon gift wrap and personalized scent card.',
                'images' => [self::IMG_CAT_GIFT, self::IMG_PARFUM],
                'variants' => [
                    ['label' => '2x50ml Gift Box', 'stock' => 4, 'price' => 94.00, 'compare_at_price' => 112.00],
                ],
            ],
            [
                'slug' => 'maison-lumiere-pocket-atomizer-trio',
                'name' => 'Pocket Fragrance Atomizer Trio (3x10ml)',
                'category' => 'gift-travel-sets',
                'brand' => 'maison-lumiere',
                'concentration' => 'Eau de Parfum',
                'scent_family' => 'Floral & Musk',
                'audience' => 'Women',
                'price' => 34.00,
                'compare_at_price' => null,
                'featured' => false,
                'rating' => 4.77,
                'short_description' => 'Refillable purse-friendly 10ml floral sprays: Rose de Mai, Iris Cachemire, Peony Blush.',
                'description' => 'Designed for flights, handbags, and evening touch-ups with leak-resistant fine mist nozzles.',
                'images' => [self::IMG_COFFRET, self::IMG_GALLERY_CRYSTAL],
                'variants' => [
                    ['label' => '3x10ml Travel Set', 'stock' => 20, 'price' => 34.00],
                ],
            ],
        ];
    }
}
