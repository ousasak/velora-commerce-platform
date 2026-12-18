<?php

namespace App\Support;

class SiteSettingsDefaults
{
    /**
     * @return array<string, array<string, mixed>>
     */
    public static function groups(): array
    {
        return [
            'branding' => [
                'logo_light' => '/assets/logo/velora-store-logo.png',
                'logo_dark' => null,
                'favicon' => '/assets/logo/velora-icon.png',
                'primary_color' => '#21A8D8',
                'secondary_color' => '#F9318D',
            ],
            'contact' => [
                'phone' => '+855 23 998 888',
                'whatsapp_url' => 'https://wa.me/85523998888',
                'email' => 'hello@velorastore.com',
                'address_km' => 'ផ្ទះលេខ ២៨ ផ្លូវ ៣១០ សង្កាត់បឹងកេងកងទី១ ខណ្ឌបឹងកេងកង រាជធានីភ្នំពេញ',
                'address_en' => 'No. 28, Street 310, BKK1, Chamkarmon, Phnom Penh',
                'map_url' => 'https://maps.google.com/?q=11.5515,104.9225',
                'facebook_url' => 'https://facebook.com',
                'instagram_url' => 'https://instagram.com',
                'tiktok_url' => 'https://tiktok.com',
                'telegram_url' => 'https://t.me/veloraperfume',
                'business_hours_km' => 'ច័ន្ទ - អាទិត្យ៖ ៨:៣០ ព្រឹក - ៨:៣០ យប់',
                'business_hours_en' => 'Mon - Sun: 8:30 AM - 8:30 PM',
            ],
            'footer' => [
                'about_km' => 'គ្រឿងសម្អាង ថែរក្សាស្បែក និងទឹកអប់ • បោះដុំ និងលក់រាយ ២៥ ខេត្ត-ក្រុង',
                'about_en' => 'Skincare, Cosmetics & Perfume • Wholesale and retail across Cambodia',
                'quick_links' => [
                    ['label_km' => 'ទំព័រដើម', 'label_en' => 'Home', 'url' => '/'],
                    ['label_km' => 'ទិញទំនិញ', 'label_en' => 'Shop', 'url' => '/products'],
                    ['label_km' => 'ប្រភេទទំនិញ', 'label_en' => 'Categories', 'url' => '/categories'],
                    ['label_km' => 'ទំនាក់ទំនង', 'label_en' => 'Contact', 'url' => '/contact'],
                ],
                'policy_links' => [
                    'privacy' => '/privacy',
                    'returns' => '/refunds',
                    'shipping' => '/shipping',
                    'terms' => '/terms',
                ],
                'payment_methods' => [
                    'aba' => true,
                    'acleda' => false,
                    'wing' => false,
                    'khqr' => true,
                    'cash_on_delivery' => true,
                ],
                'copyright_km' => '',
                'copyright_en' => 'Velora Store. Beauty, Skincare & Perfume',
            ],
            'seo' => [
                'site_title_km' => 'Velora Store | ហាងគ្រឿងសម្អាង ថែរក្សាស្បែក និងទឹកអប់',
                'site_title_en' => 'Velora Store | Skincare, Cosmetics & Perfume',
                'meta_description_km' => 'ស្វែងរកផលិតផលថែរក្សាស្បែក គ្រឿងសម្អាង និងទឹកអប់គុណភាពខ្ពស់ពី Velora Store។',
                'meta_description_en' => 'Discover curated skincare, cosmetics, and signature perfumes at Velora Store.',
                'og_image' => '/assets/logo/velora-store-logo.png',
                'keywords' => [],
                'google_analytics_id' => '',
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public static function defaultBanner(): array
    {
        return [
            'media_type' => 'image',
            'media_url' => '/storage/images/banners/beauty-hero-banner.jpg',
            'mobile_media_url' => null,
            'poster_url' => '/storage/images/banners/beauty-hero-banner.jpg',
            'eyebrow_km' => '✨ ម៉ូដថ្មីឆ្នាំ ២០២៦',
            'eyebrow_en' => '✨ NEW BEAUTY COLLECTION 2026',
            'headline_km' => 'ថែរក្សាស្បែក និងសម្រស់ប្រណិត',
            'headline_en' => 'Radiant Skincare & Signature Scents',
            'subtitle_km' => 'ផលិតផលថែរក្សាស្បែក គ្រឿងសម្អាង និងទឹកអប់គុណភាពខ្ពស់ • ដឹកជញ្ជូន ២៥ ខេត្ត-ក្រុង',
            'subtitle_en' => 'Curated skincare, luminous cosmetics, and timeless perfumes.',
            'button_text_km' => 'ទិញឥឡូវនេះ',
            'button_text_en' => 'Shop Beauty',
            'button_url' => '/products',
            'text_align' => 'left',
            'overlay_opacity' => 40,
            'is_active' => true,
            'sort_order' => 0,
            'starts_at' => null,
            'ends_at' => null,
        ];
    }
}
