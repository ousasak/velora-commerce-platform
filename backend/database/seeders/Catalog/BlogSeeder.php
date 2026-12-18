<?php

namespace Database\Seeders\Catalog;

use App\Models\Site\BlogPost;
use App\Services\CloudinaryService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class BlogSeeder extends Seeder
{
    public function run(): void
    {
        $covers = $this->resolveCovers();
        $articles = $this->articles();

        foreach ($articles as $index => $article) {
            $slug = Str::slug($article['slug'] ?? $article['title']);
            $coverKey = $article['cover'];
            $coverImage = $covers[$coverKey] ?? $coverKey;

            BlogPost::query()->updateOrCreate(
                ['slug' => $slug],
                [
                    'title' => $article['title'],
                    'excerpt' => $article['excerpt'],
                    'body' => $this->buildStructuredBody($article),
                    'cover_image' => $coverImage,
                    'author_name' => $article['author'],
                    'category' => $article['category'],
                    'meta_title' => $article['title'].' | Velora Store Journal',
                    'meta_description' => Str::limit($article['excerpt'], 155, ''),
                    'is_published' => true,
                    'published_at' => now()->subDays(count($articles) - $index)->setTime(9, 0),
                ]
            );
        }

        $this->command?->info('Seeded '.count($articles).' Velora Store beauty articles.');
    }

    /**
     * @return array<string, string>
     */
    private function resolveCovers(): array
    {
        $localPaths = [
            'skincare' => '/storage/images/categories/beauty/skincare.jpg',
            'cosmetics' => '/storage/images/categories/beauty/cosmetics.jpg',
            'perfume' => '/storage/images/categories/beauty/perfume.jpg',
            'suncare' => '/storage/images/categories/beauty/sun-care-serums.jpg',
            'giftsets' => '/storage/images/categories/beauty/gift-travel-sets.jpg',
            'hero' => '/storage/images/banners/beauty-hero-banner.jpg',
            'promo' => '/storage/images/banners/beauty-promo-square.jpg',
        ];

        $cloudinary = app(CloudinaryService::class);
        if (! $cloudinary->isConfigured()) {
            return $localPaths;
        }

        $storagePublicRoot = realpath(storage_path('app/public'));
        if ($storagePublicRoot === false) {
            return $localPaths;
        }

        $resolved = $localPaths;
        foreach ($localPaths as $key => $relativePath) {
            $diskRelative = ltrim(substr($relativePath, strlen('/storage')), '/');
            $absolute = $storagePublicRoot.DIRECTORY_SEPARATOR.str_replace('/', DIRECTORY_SEPARATOR, $diskRelative);
            if (! is_file($absolute)) {
                continue;
            }
            $uploaded = $cloudinary->uploadLocalFile($absolute, 'beauty-blog-'.$key, 'velora-store/blog');
            $resolved[$key] = $uploaded['secure_url'];
        }

        return $resolved;
    }

    /**
     * @return list<array{
     *   slug?: string,
     *   title: string,
     *   category: string,
     *   excerpt: string,
     *   author: string,
     *   cover: string,
     *   sections: list<array{heading: string, content: string}>
     * }>
     */
    private function articles(): array
    {
        return [
            [
                'slug' => 'how-to-build-a-basic-skincare-routine',
                'title' => 'How to Build a Basic Skincare Routine',
                'category' => 'Skincare',
                'excerpt' => 'A simple three-step morning and evening skincare routine suited for warm, humid weather in Cambodia.',
                'author' => 'Velora Beauty Editorial',
                'cover' => 'skincare',
                'sections' => [
                    ['heading' => 'Start with the three essentials', 'content' => 'A reliable routine needs only a gentle cleanser, a lightweight moisturizer, and broad-spectrum sunscreen during the day.'],
                    ['heading' => 'Keep mornings light and protective', 'content' => 'In humid weather, rinse or use a mild gel cleanser, apply a hydrating serum or lotion if needed, and finish with SPF 50 sunscreen before heading outdoors.'],
                    ['heading' => 'Focus evenings on cleansing and comfort', 'content' => 'Remove sunscreen and daily dust thoroughly at night before applying a soothing moisturizer to support your skin barrier overnight.'],
                ],
            ],
            [
                'slug' => 'understanding-your-skin-type',
                'title' => 'Understanding Your Skin Type',
                'category' => 'Skincare',
                'excerpt' => 'Learn how to identify normal, oily, dry, combination, or sensitive skin before choosing daily products.',
                'author' => 'Velora Beauty Editorial',
                'cover' => 'suncare',
                'sections' => [
                    ['heading' => 'Observe after cleansing', 'content' => 'Wash with a mild cleanser, pat dry, and wait 30 minutes without applying products to notice natural oil or tightness patterns.'],
                    ['heading' => 'Match textures to your skin zone', 'content' => 'Combination skin often feels shiny in the T-zone yet balanced on the cheeks, so gel moisturizers work well without feeling heavy.'],
                    ['heading' => 'Adjust with seasons and air conditioning', 'content' => 'Spending long hours in air-conditioned offices can leave skin feeling drier even in tropical climates.'],
                ],
            ],
            [
                'slug' => 'oily-skin-care-tips',
                'title' => 'Oily Skin Care Tips',
                'category' => 'Skincare',
                'excerpt' => 'Practical daily habits to balance excess shine without stripping your skin barrier.',
                'author' => 'Velora Skincare Studio',
                'cover' => 'skincare',
                'sections' => [
                    ['heading' => 'Avoid harsh foaming cleansers', 'content' => 'Over-washing can leave oily skin feeling tight and trigger even more surface oil production later in the day.'],
                    ['heading' => 'Choose water-light hydration', 'content' => 'Skip heavy occlusive balms during the day and look for non-comedogenic gel textures with niacinamide or hyaluronic acid.'],
                    ['heading' => 'Use blotting papers instead of extra powder', 'content' => 'Gently pressing blotting paper removes midday shine cleanly without caking makeup.'],
                ],
            ],
            [
                'slug' => 'dry-skin-care-guide',
                'title' => 'Dry Skin Care Guide',
                'category' => 'Skincare',
                'excerpt' => 'Comfort-focused layering steps to lock in moisture and reduce flakiness.',
                'author' => 'Velora Skincare Studio',
                'cover' => 'hero',
                'sections' => [
                    ['heading' => 'Cleanse with lukewarm water', 'content' => 'Hot showers and high-foaming washes quickly pull essential surface lipids from dry skin.'],
                    ['heading' => 'Apply moisturizer to damp skin', 'content' => 'Smoothing your cream onto slightly damp skin right after cleansing helps trap hydration longer.'],
                    ['heading' => 'Layer a hydrating mask overnight', 'content' => 'Using a rich sleeping mask two to three evenings a week keeps skin feeling soft and comfortable.'],
                ],
            ],
            [
                'slug' => 'how-to-choose-a-facial-cleanser',
                'title' => 'How to Choose a Facial Cleanser',
                'category' => 'Skincare',
                'excerpt' => 'Compare gel, cream, and micellar cleansers to find the gentlest wash for your skin.',
                'author' => 'Velora Skincare Studio',
                'cover' => 'skincare',
                'sections' => [
                    ['heading' => 'Look for balanced pH and mild surfactants', 'content' => 'A well-formulated cleanser removes sweat and city dust while leaving skin supple rather than squeaky tight.'],
                    ['heading' => 'Gel vs. cream textures', 'content' => 'Gel cleansers suit oily and combination skin, while cream or milk formulas offer added cushion for dry or sensitive skin.'],
                    ['heading' => 'Double cleansing for heavy makeup or water-resistant SPF', 'content' => 'Pair an oil or micellar first cleanse with your regular gentle wash in the evening.'],
                ],
            ],
            [
                'slug' => 'sunscreen-how-to-choose-and-apply-it',
                'title' => 'Sunscreen: How to Choose and Apply It',
                'category' => 'Skincare',
                'excerpt' => 'How to pick breathable daily SPF textures and apply enough coverage for sunny days.',
                'author' => 'Velora Beauty Editorial',
                'cover' => 'suncare',
                'sections' => [
                    ['heading' => 'Check SPF and broad-spectrum PA ratings', 'content' => 'Look for SPF 30 to 50+ with broad UVA/UVB protection for strong tropical sun exposure.'],
                    ['heading' => 'Use the two-finger guideline', 'content' => 'Apply enough sunscreen evenly across your face, jawline, ears, and neck 15 minutes before sun exposure.'],
                    ['heading' => 'Reapply after outdoor commuting', 'content' => 'Keep a compact cushion or airy UV fluid in your bag to top up every two to three hours when outdoors.'],
                ],
            ],
            [
                'slug' => 'common-skincare-mistakes',
                'title' => 'Common Skincare Mistakes to Avoid',
                'category' => 'Skincare',
                'excerpt' => 'Simple adjustments that save money and help keep your routine gentle and consistent.',
                'author' => 'Velora Beauty Editorial',
                'cover' => 'promo',
                'sections' => [
                    ['heading' => 'Introducing too many actives at once', 'content' => 'Layering multiple exfoliating acids and strong vitamin serums together often leads to unnecessary irritation.'],
                    ['heading' => 'Skipping sunscreen on cloudy mornings', 'content' => 'Daylight UV rays still reach skin through clouds and windows throughout the year.'],
                    ['heading' => 'Forgetting your neck and hands', 'content' => 'Extend leftover serum and sunscreen down your neck and backs of hands daily.'],
                ],
            ],
            [
                'slug' => 'beginner-guide-to-moisturizers',
                'title' => 'Beginner Guide to Moisturizers',
                'category' => 'Skincare',
                'excerpt' => 'Understand gels, lotions, and creams so you can pick the right hydration level year-round.',
                'author' => 'Velora Skincare Studio',
                'cover' => 'skincare',
                'sections' => [
                    ['heading' => 'Know humectants vs. emollients', 'content' => 'Ingredients like glycerin and hyaluronic acid draw water in, while squalane and ceramides soften and seal moisture.'],
                    ['heading' => 'Daytime vs. nighttime textures', 'content' => 'Use light gel-creams under sunscreen during the day and richer creams overnight if you sleep in air conditioning.'],
                ],
            ],
            [
                'slug' => 'how-to-choose-the-right-foundation-shade',
                'title' => 'How to Choose the Right Foundation Shade',
                'category' => 'Cosmetics & Makeup',
                'excerpt' => 'Determine warm, cool, or neutral undertones and test cushion or liquid shades in natural light.',
                'author' => 'Velora Makeup Desk',
                'cover' => 'cosmetics',
                'sections' => [
                    ['heading' => 'Identify your undertone first', 'content' => 'Check whether golden-olive, rosy, or balanced neutral shades blend most seamlessly along your jawline.'],
                    ['heading' => 'Swatch between cheek and neck', 'content' => 'Compare two adjacent shades in indirect daylight rather than under indoor yellow bulbs.'],
                    ['heading' => 'Wait five minutes for oxidation checks', 'content' => 'Allow cushion or liquid foundation to dry briefly so you see the true final finish.'],
                ],
            ],
            [
                'slug' => 'everyday-makeup-essentials',
                'title' => 'Everyday Makeup Essentials',
                'category' => 'Cosmetics & Makeup',
                'excerpt' => 'Build a breathable five-minute daily pouch for office, campus, and café meetups.',
                'author' => 'Velora Makeup Desk',
                'cover' => 'cosmetics',
                'sections' => [
                    ['heading' => 'Five versatile staples', 'content' => 'A cushion compact with SPF, brow pencil, soft cream blush, curling mascara, and hydrating lip tint cover nearly every weekday look.'],
                    ['heading' => 'Prioritize multi-use cream formulas', 'content' => 'Soft cream tints double cleanly on both cheeks and lips for quick touch-ups on the go.'],
                ],
            ],
            [
                'slug' => 'how-to-choose-lipstick-colors',
                'title' => 'How to Choose Lipstick Colors',
                'category' => 'Cosmetics & Makeup',
                'excerpt' => 'Pair rosewood, coral, berry, and terracotta shades effortlessly with your outfit and undertone.',
                'author' => 'Velora Makeup Desk',
                'cover' => 'cosmetics',
                'sections' => [
                    ['heading' => 'Warm vs. cool everyday picks', 'content' => 'Warm undertones shine in peach-nude, warm coral, and brick terracotta; cool undertones pair naturally with roseberry and mauve pinks.'],
                    ['heading' => 'Pick finishes by occasion', 'content' => 'Velvet blur tints create an effortless daytime stain, while satin formulas polish evening outfits.'],
                ],
            ],
            [
                'slug' => 'makeup-tips-for-beginners',
                'title' => 'Makeup Tips for Beginners',
                'category' => 'Cosmetics & Makeup',
                'excerpt' => 'Easy prep, thin-layer application, and smudge-resistant finishing steps.',
                'author' => 'Velora Makeup Desk',
                'cover' => 'promo',
                'sections' => [
                    ['heading' => 'Prep skin five minutes before base makeup', 'content' => 'Let sunscreen and moisturizer settle cleanly so cushion foundation glides evenly without pilling.'],
                    ['heading' => 'Build thin layers gradually', 'content' => 'Tap light layers from the center of your face outward for a natural skin-like finish.'],
                ],
            ],
            [
                'slug' => 'how-to-store-your-cosmetics',
                'title' => 'How to Store Your Cosmetics Properly',
                'category' => 'Cosmetics & Makeup',
                'excerpt' => 'Protect lip tints, cushions, and mascaras from heat and humidity for better freshness.',
                'author' => 'Velora Beauty Editorial',
                'cover' => 'giftsets',
                'sections' => [
                    ['heading' => 'Keep away from direct sunlight and steamy showers', 'content' => 'Heat and moisture shorten shelf life; store everyday pouches in a cool drawer or vanity tray.'],
                    ['heading' => 'Replace mascara and liquid liners regularly', 'content' => 'Close caps tightly after each use and follow packaging Period-After-Opening (PAO) icons.'],
                ],
            ],
            [
                'slug' => 'understanding-eau-de-parfum-and-eau-de-toilette',
                'title' => 'Understanding Eau de Parfum and Eau de Toilette',
                'category' => 'Perfume & Fragrance',
                'excerpt' => 'Explore fragrance oil concentrations and which style fits daytime commutes vs. evenings.',
                'author' => 'Velora Fragrance Desk',
                'cover' => 'perfume',
                'sections' => [
                    ['heading' => 'Concentration differences explained', 'content' => 'Eau de Parfum typically holds a higher aromatic oil concentration than Eau de Toilette, giving a warmer, longer-lasting trail.'],
                    ['heading' => 'Choosing for warm afternoons vs. dinner events', 'content' => 'Breezy citrus or white tea EDT scents feel refreshing midday, while richer floral-amber EDP shines at night.'],
                ],
            ],
            [
                'slug' => 'how-to-choose-a-perfume',
                'title' => 'How to Choose a Signature Perfume',
                'category' => 'Perfume & Fragrance',
                'excerpt' => 'How to test discovery vials across floral, woody, fresh, and gourmand families.',
                'author' => 'Velora Fragrance Desk',
                'cover' => 'perfume',
                'sections' => [
                    ['heading' => 'Sample slowly with discovery vials', 'content' => 'Spray one scent per wrist and let it settle over two hours before deciding on a full 50ml or 100ml bottle.'],
                    ['heading' => 'Test no more than three scents per session', 'content' => 'Stepping away for fresh air prevents nose fatigue while comparing fragrance notes.'],
                ],
            ],
            [
                'slug' => 'tips-for-making-your-perfume-last-longer',
                'title' => 'Tips for Making Your Perfume Last Longer',
                'category' => 'Perfume & Fragrance',
                'excerpt' => 'Simple hydration and pulse-point habits to keep your scent smooth throughout the day.',
                'author' => 'Velora Fragrance Desk',
                'cover' => 'perfume',
                'sections' => [
                    ['heading' => 'Apply after unscented body lotion', 'content' => 'Fragrance clings more evenly to hydrated skin than to dry skin.'],
                    ['heading' => 'Mist pulse points without rubbing wrists together', 'content' => 'Rubbing breaks top notes faster; let your spray air-dry on inner wrists, collarbones, or behind the ears.'],
                ],
            ],
            [
                'slug' => 'how-to-store-perfumes-properly',
                'title' => 'How to Store Perfumes Properly',
                'category' => 'Perfume & Fragrance',
                'excerpt' => 'Keep your fragrance bottles vibrant by shielding them from light, heat, and bathroom humidity.',
                'author' => 'Velora Fragrance Desk',
                'cover' => 'hero',
                'sections' => [
                    ['heading' => 'Store bottles upright in their box or a cool cabinet', 'content' => 'Direct window sunlight and temperature swings degrade delicate top notes over time.'],
                    ['heading' => 'Use travel atomizers for handbags', 'content' => 'Carry a 10ml travel vial during sunny commutes while keeping your main glass flacon safe at home.'],
                ],
            ],
            [
                'slug' => 'fragrance-notes-explained',
                'title' => 'Fragrance Notes Explained: Top, Heart & Base',
                'category' => 'Perfume & Fragrance',
                'excerpt' => 'Discover why a perfume smells bright at first spritz and warms into woods or musk hours later.',
                'author' => 'Velora Fragrance Desk',
                'cover' => 'perfume',
                'sections' => [
                    ['heading' => 'Top notes make the first impression', 'content' => 'Citrus, pear, and crisp herbs greet you in the first 15 minutes after spraying.'],
                    ['heading' => 'Heart and base notes define the dry-down', 'content' => 'Florals shape the middle hours while musk, vanilla, and cedarwood anchor the long-lasting finish.'],
                ],
            ],
            [
                'slug' => 'how-to-read-skincare-product-labels',
                'title' => 'How to Read Skincare Product Labels',
                'category' => 'Product Education',
                'excerpt' => 'Decode INCI ingredient order, expiry dates, and PAO jar symbols before opening a bottle.',
                'author' => 'Velora Beauty Editorial',
                'cover' => 'giftsets',
                'sections' => [
                    ['heading' => 'Ingredient lists are ordered by concentration', 'content' => 'The first five to seven listed ingredients typically make up most of the formula, with botanical extracts and fragrance often near the bottom.'],
                    ['heading' => 'Spot Period After Opening (PAO) icons', 'content' => 'A small open jar marked 6M or 12M shows how many months a product stays optimal once unsealed.'],
                ],
            ],
            [
                'slug' => 'understanding-common-skincare-ingredients',
                'title' => 'Understanding Common Skincare Ingredients',
                'category' => 'Product Education',
                'excerpt' => 'Plain-English overview of niacinamide, vitamin C, hyaluronic acid, and ceramides.',
                'author' => 'Velora Skincare Studio',
                'cover' => 'suncare',
                'sections' => [
                    ['heading' => 'Hydrators and barrier supporters', 'content' => 'Hyaluronic acid, glycerin, panthenol, and ceramides focus on moisture retention and soft texture.'],
                    ['heading' => 'Brightening and pore-care favorites', 'content' => 'Niacinamide and stabilized vitamin C derivatives are popular daytime options alongside diligent sunscreen use.'],
                ],
            ],
            [
                'slug' => 'how-to-introduce-new-products-into-your-routine',
                'title' => 'How to Introduce New Products into Your Routine',
                'category' => 'Product Education',
                'excerpt' => 'Why adding one new product every week or two makes it easy to tell what works best for your skin.',
                'author' => 'Velora Beauty Editorial',
                'cover' => 'skincare',
                'sections' => [
                    ['heading' => 'Add one item at a time', 'content' => 'If you open three new bottles on the same night, you will not know which formula caused a shine or sensitivity shift.'],
                    ['heading' => 'Start with alternate evenings for active serums', 'content' => 'Give skin time to adjust comfortably before using new serums daily.'],
                ],
            ],
            [
                'slug' => 'how-to-patch-test-a-new-skincare-product',
                'title' => 'How to Patch Test a New Skincare Product',
                'category' => 'Product Education',
                'excerpt' => 'A simple 24-hour patch check behind the ear or inner forearm before full-face application.',
                'author' => 'Velora Skincare Studio',
                'cover' => 'suncare',
                'sections' => [
                    ['heading' => 'Pick a discreet small test spot', 'content' => 'Apply a pea-sized dot on clean skin along the inner forearm or just below the ear and monitor for 24 to 48 hours.'],
                    ['heading' => 'Discontinue if redness or itching appears', 'content' => 'Patch testing takes one quiet evening and helps you shop new beauty finds with greater confidence.'],
                ],
            ],
        ];
    }

    /**
     * @param  array{
     *   title: string,
     *   category: string,
     *   excerpt: string,
     *   author: string,
     *   sections: list<array{heading: string, content: string}>
     * }  $article
     */
    private function buildStructuredBody(array $article): string
    {
        $parts = [
            '<p>'.e($article['excerpt']).'</p>',
        ];

        foreach ($article['sections'] as $section) {
            $parts[] = '<p><strong>'.e($section['heading']).':</strong> '.e($section['content']).'</p>';
        }

        $parts[] = '<p>Browse matching skincare, cosmetics, and fragrance picks across Velora Store, and select the shade or bottle size that fits your daily routine.</p>';

        return implode("\n", $parts);
    }
}
