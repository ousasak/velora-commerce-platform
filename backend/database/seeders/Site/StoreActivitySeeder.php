<?php

namespace Database\Seeders\Site;

use App\Enums\Site\StoreActivityType;
use App\Models\Site\StoreActivity;
use App\Support\SiteContentCache;
use Illuminate\Database\Seeder;

class StoreActivitySeeder extends Seeder
{
    public function run(): void
    {
        $items = [
            [
                'title_en' => 'Velora Boutique Fragrance Consultation',
                'title_km' => 'ការប្រឹក្សាជ្រើសរើសក្លិនទឹកអប់នៅហាង វេឡូរ៉ា',
                'description_en' => 'Personalized one-on-one perfume consultation with our scent specialists.',
                'description_km' => 'ការប្រឹក្សា និងណែនាំជ្រើសរើសក្លិនទឹកអប់ផ្ទាល់ខ្លួនជាមួយអ្នកជំនាញ។',
                'image_url' => '/storage/images/activities/activity-01.jpg',
                'activity_type' => StoreActivityType::Event->value,
                'location' => 'Phnom Penh',
                'activity_date' => '2026-10-18',
                'is_active' => true,
                'sort_order' => 0,
            ],
            [
                'title_en' => 'Outdoor Botanical & Fragrance Expo Booth',
                'title_km' => 'ស្តង់ពិព័រណ៍ទឹកអប់ និងប្រេងធម្មជាតិ វេឡូរ៉ា',
                'description_en' => 'Showcasing botanical sprays, essential oils, and handcrafted scents at the Phnom Penh fair.',
                'description_km' => 'ការដាក់តាំងបង្ហាញទឹកអប់ និងប្រេងក្រអូបធម្មជាតិក្នុងកម្មវិធីពិព័រណ៍ពាណិជ្ជកម្ម។',
                'image_url' => '/storage/images/activities/activity-02.jpg',
                'activity_type' => StoreActivityType::Exhibition->value,
                'location' => 'Koh Pich Exhibition Center',
                'activity_date' => '2026-10-24',
                'is_active' => true,
                'sort_order' => 1,
            ],
            [
                'title_en' => 'Signature Fragrance Gallery Showcase',
                'title_km' => 'ការតាំងបង្ហាញបណ្តុំទឹកអប់ប្រណិត',
                'description_en' => 'Illuminated wall of signature Eau de Parfum collections at our flagship showroom.',
                'description_km' => 'បន្ទប់តាំងបង្ហាញទឹកអប់ប្រណិតគ្រប់ក្លិនរបស់ហាង វេឡូរ៉ា។',
                'image_url' => '/storage/images/activities/activity-03.jpg',
                'activity_type' => StoreActivityType::Exhibition->value,
                'location' => 'BKK1, Phnom Penh',
                'activity_date' => '2026-10-30',
                'is_active' => true,
                'sort_order' => 2,
            ],
            [
                'title_en' => 'Garden Pop-Up Scent Tasting',
                'title_km' => 'កម្មវិធីសាកល្បងក្លិនទឹកអប់ក្រៅអគារ',
                'description_en' => 'Weekend outdoor tasting table welcoming guests to discover seasonal scents.',
                'description_km' => 'ស្តង់សាកល្បងក្លិនទឹកអប់ចុងសប្តាហ៍ ស្វាគមន៍អតិថិជនទូទៅ។',
                'image_url' => '/storage/images/activities/activity-04.jpg',
                'activity_type' => StoreActivityType::Event->value,
                'location' => 'Siem Reap',
                'activity_date' => '2026-11-04',
                'is_active' => true,
                'sort_order' => 3,
            ],
            [
                'title_en' => 'Community Beauty & Makeup Workshop',
                'title_km' => 'សិក្ខាសាលាបណ្តុះបណ្តាលផ្នែកសម្រស់ និងគ្រឿងសម្អាង',
                'description_en' => 'Interactive hands-on makeup and skincare session with our beauty trainers.',
                'description_km' => 'វគ្គចែករំលែកបទពិសោធន៍ថែរក្សាស្បែក និងតុបតែងមុខជាមួយគ្រូជំនាញ។',
                'image_url' => '/storage/images/activities/activity-05.jpg',
                'activity_type' => StoreActivityType::Community->value,
                'location' => 'Phnom Penh',
                'activity_date' => '2026-11-08',
                'is_active' => true,
                'sort_order' => 4,
            ],
            [
                'title_en' => 'Small-Batch Perfume Bottling & Craft',
                'title_km' => 'ដំណើរការផ្សំ និងច្រកទឹកអប់យ៉ាងផ្ចិតផ្ចង់',
                'description_en' => 'Precision small-batch formulation ensuring lasting fragrance quality in every flacon.',
                'description_km' => 'ការត្រួតពិនិត្យគុណភាព និងច្រកទឹកអប់ដោយយកចិត្តទុកដាក់ខ្ពស់។',
                'image_url' => '/storage/images/activities/activity-06.jpg',
                'activity_type' => StoreActivityType::Launch->value,
                'location' => 'Velora Fragrance Studio',
                'activity_date' => '2026-11-12',
                'is_active' => true,
                'sort_order' => 5,
            ],
            [
                'title_en' => 'Essence Library & Scent Discovery',
                'title_km' => 'បណ្ណាល័យក្លិនទឹកអប់ និងការស្វែងយល់ពីក្លិន',
                'description_en' => 'Exploring rare amber, floral, and woody notes curated for Cambodian climates.',
                'description_km' => 'ការសិក្សា និងសម្រិតសម្រាំងក្លិនទឹកអប់ដែលស័ក្តិសមនឹងអាកាសធាតុកម្ពុជា។',
                'image_url' => '/storage/images/activities/activity-07.jpg',
                'activity_type' => StoreActivityType::Exhibition->value,
                'location' => 'Phnom Penh',
                'activity_date' => '2026-11-16',
                'is_active' => true,
                'sort_order' => 6,
            ],
            [
                'title_en' => 'Flagship Beauty Space Opening',
                'title_km' => 'ពិធីសម្ពោធសាខាថ្មី វេឡូរ៉ា ស្ទ័រ',
                'description_en' => 'Welcoming guests into our modern skincare and perfume flagship store.',
                'description_km' => 'ស្វាគមន៍អតិថិជនមកកាន់សាខាតាំងបង្ហាញផលិតផលសម្រស់ និងទឹកអប់ទំនើប។',
                'image_url' => '/storage/images/activities/activity-08.jpg',
                'activity_type' => StoreActivityType::Launch->value,
                'location' => 'AEON Mall Sen Sok',
                'activity_date' => '2026-11-20',
                'is_active' => true,
                'sort_order' => 7,
            ],
            [
                'title_en' => 'Signature Amber Perfume Spotlight',
                'title_km' => 'ការណែនាំទឹកអប់ក្លិនប្រណិតប្រចាំរដូវកាល',
                'description_en' => 'Customer favorite warm amber Eau de Parfum featured in our seasonal showcase.',
                'description_km' => 'ទឹកអប់ក្លិនកក់ក្តៅប្រណិតដែលទទួលបានការគាំទ្រខ្ពស់ពីអតិថិជន។',
                'image_url' => '/storage/images/activities/activity-09.jpg',
                'activity_type' => StoreActivityType::Promotion->value,
                'location' => 'AEON Mall Phnom Penh',
                'activity_date' => '2026-11-24',
                'is_active' => true,
                'sort_order' => 8,
            ],
            [
                'title_en' => 'Beauty Specialist Product Training',
                'title_km' => 'ការបណ្តុះបណ្តាលអ្នកប្រឹក្សាសម្រស់ប្រចាំហាង',
                'description_en' => 'Ongoing product knowledge training for our store consultants across Cambodia.',
                'description_km' => 'ការពង្រឹងជំនាញណែនាំផលិតផលសម្រាប់បុគ្គលិកប្រឹក្សាសម្រស់។',
                'image_url' => '/storage/images/activities/activity-10.jpg',
                'activity_type' => StoreActivityType::Community->value,
                'location' => 'Phnom Penh',
                'activity_date' => '2026-11-27',
                'is_active' => true,
                'sort_order' => 9,
            ],
            [
                'title_en' => 'Mall Shopping & Gift Bag Promotion',
                'title_km' => 'កម្មវិធីផ្សព្វផ្សាយពិសេសនៅផ្សារទំនើប',
                'description_en' => 'Shoppers celebrating weekend bundle deals and complimentary gift bags.',
                'description_km' => 'អតិថិជនរីករាយជាមួយប្រូម៉ូសិនឈុតពិសេស និងកាដូបន្ថែមចុងសប្តាហ៍។',
                'image_url' => '/storage/images/activities/activity-11.jpg',
                'activity_type' => StoreActivityType::Promotion->value,
                'location' => 'Chip Mong 271 Mega Mall',
                'activity_date' => '2026-12-01',
                'is_active' => true,
                'sort_order' => 10,
            ],
            [
                'title_en' => 'Radiance Serum Live Demonstration',
                'title_km' => 'ការបង្ហាញផ្ទាល់ពីសេរ៉ូមថែរក្សាស្បែក',
                'description_en' => 'Live serum texture and absorption demo during our skincare roadshow.',
                'description_km' => 'ការសាកល្បងផ្ទាល់នូវគុណភាពសេរ៉ូមជួយឱ្យស្បែកភ្លឺថ្លា។',
                'image_url' => '/storage/images/activities/activity-12.jpg',
                'activity_type' => StoreActivityType::Event->value,
                'location' => 'Battambang',
                'activity_date' => '2026-12-04',
                'is_active' => true,
                'sort_order' => 11,
            ],
            [
                'title_en' => 'Luxury Velvet Gift Pouch Edition',
                'title_km' => 'ឈុតកាដូទឹកអប់ និងថង់វ៉េលវេតប្រណិត',
                'description_en' => 'Curated holiday gift displays packaged in signature dark velvet pouches.',
                'description_km' => 'ការវេចខ្ចប់ឈុតកាដូប្រណិតសម្រាប់រដូវកាលបុណ្យ និងឱកាសពិសេស។',
                'image_url' => '/storage/images/activities/activity-13.jpg',
                'activity_type' => StoreActivityType::Promotion->value,
                'location' => 'Nationwide 25 Provinces',
                'activity_date' => '2026-12-07',
                'is_active' => true,
                'sort_order' => 12,
            ],
            [
                'title_en' => 'Customer Appreciation Weekend Fair',
                'title_km' => 'កម្មវិធីថ្លែងអំណរគុណអតិថិជនចុងសប្តាហ៍',
                'description_en' => 'Happy customers enjoying member-exclusive perfume discounts and gifts.',
                'description_km' => 'ការបញ្ចុះតម្លៃពិសេស និងកាដូអនុស្សាវរីយ៍សម្រាប់អតិថិជនគាំទ្រ វេឡូរ៉ា។',
                'image_url' => '/storage/images/activities/activity-14.jpg',
                'activity_type' => StoreActivityType::Community->value,
                'location' => 'AEON Mall Mean Chey',
                'activity_date' => '2026-12-10',
                'is_active' => true,
                'sort_order' => 13,
            ],
            [
                'title_en' => 'Evening Signature Mist Experience',
                'title_km' => 'បទពិសោធន៍ក្លិនទឹកអប់ប្រណិតពេលរាត្រី',
                'description_en' => 'Exclusive evening fragrance premiere showcasing our fine-mist crystal bottles.',
                'description_km' => 'កម្មវិធីបង្ហាញក្លិនទឹកអប់ប្រណិតសម្រាប់កម្មវិធីជប់លៀងពេលល្ងាច។',
                'image_url' => '/storage/images/activities/activity-15.jpg',
                'activity_type' => StoreActivityType::Launch->value,
                'location' => 'Phnom Penh',
                'activity_date' => '2026-12-12',
                'is_active' => true,
                'sort_order' => 14,
            ],
            [
                'title_en' => 'Artisan Display & Retail Partner Showcase',
                'title_km' => 'ការតាំងបង្ហាញសម្រាប់ដៃគូបោះដុំ និងលក់រាយ',
                'description_en' => 'Partner showcase presenting our curated beauty and fragrance shelf concepts.',
                'description_km' => 'កម្មវិធីណែនាំការរៀបចំតាំងបង្ហាញផលិតផលសម្រាប់ដៃគូបោះដុំទូទាំងប្រទេស។',
                'image_url' => '/storage/images/activities/activity-16.jpg',
                'activity_type' => StoreActivityType::Exhibition->value,
                'location' => 'Phnom Penh',
                'activity_date' => '2026-12-15',
                'is_active' => true,
                'sort_order' => 15,
            ],
        ];

        foreach ($items as $item) {
            StoreActivity::query()->updateOrCreate(
                ['image_url' => $item['image_url']],
                $item,
            );
        }

        // Remove older placeholder rows that pointed outside /storage/images/activities/
        StoreActivity::query()
            ->where('image_url', 'not like', '/storage/images/activities/%')
            ->whereNull('cloudinary_public_id')
            ->delete();

        SiteContentCache::clear();
    }
}
