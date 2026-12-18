<?php

namespace App\Support;

/**
 * Centralized dataset of all 25 Cambodian provinces and capital.
 */
final class CambodiaProvinces
{
    /**
     * @return list<array{code: string, name_en: string, name_km: string, zone: string}>
     */
    public static function all(): array
    {
        return [
            ['code' => 'PP', 'name_en' => 'Phnom Penh', 'name_km' => 'រាជធានីភ្នំពេញ', 'zone' => 'capital'],
            ['code' => 'BMC', 'name_en' => 'Banteay Meanchey', 'name_km' => 'បន្ទាយមានជ័យ', 'zone' => 'province'],
            ['code' => 'BTB', 'name_en' => 'Battambang', 'name_km' => 'បាត់ដំបង', 'zone' => 'province'],
            ['code' => 'KPC', 'name_en' => 'Kampong Cham', 'name_km' => 'កំពង់ចាម', 'zone' => 'province'],
            ['code' => 'KCN', 'name_en' => 'Kampong Chhnang', 'name_km' => 'កំពង់ឆ្នាំង', 'zone' => 'province'],
            ['code' => 'KSP', 'name_en' => 'Kampong Speu', 'name_km' => 'កំពង់ស្ពឺ', 'zone' => 'province'],
            ['code' => 'KTM', 'name_en' => 'Kampong Thom', 'name_km' => 'កំពង់ធំ', 'zone' => 'province'],
            ['code' => 'KPT', 'name_en' => 'Kampot', 'name_km' => 'កំពត', 'zone' => 'province'],
            ['code' => 'KDL', 'name_en' => 'Kandal', 'name_km' => 'កណ្តាល', 'zone' => 'province'],
            ['code' => 'KEP', 'name_en' => 'Kep', 'name_km' => 'កែប', 'zone' => 'province'],
            ['code' => 'KKG', 'name_en' => 'Koh Kong', 'name_km' => 'កោះកុង', 'zone' => 'province'],
            ['code' => 'KRT', 'name_en' => 'Kratie', 'name_km' => 'ក្រចេះ', 'zone' => 'province'],
            ['code' => 'MDK', 'name_en' => 'Mondulkiri', 'name_km' => 'មណ្ឌលគិរី', 'zone' => 'province'],
            ['code' => 'OMC', 'name_en' => 'Oddar Meanchey', 'name_km' => 'ឧត្តរមានជ័យ', 'zone' => 'province'],
            ['code' => 'PLN', 'name_en' => 'Pailin', 'name_km' => 'ប៉ៃលិន', 'zone' => 'province'],
            ['code' => 'SHV', 'name_en' => 'Preah Sihanouk', 'name_km' => 'ព្រះសីហនុ', 'zone' => 'province'],
            ['code' => 'PVH', 'name_en' => 'Preah Vihear', 'name_km' => 'ព្រះវិហារ', 'zone' => 'province'],
            ['code' => 'PVG', 'name_en' => 'Prey Veng', 'name_km' => 'ព្រៃវែង', 'zone' => 'province'],
            ['code' => 'PST', 'name_en' => 'Pursat', 'name_km' => 'ពោធិ៍សាត់', 'zone' => 'province'],
            ['code' => 'RTK', 'name_en' => 'Ratanakiri', 'name_km' => 'រតនគិរី', 'zone' => 'province'],
            ['code' => 'SRP', 'name_en' => 'Siem Reap', 'name_km' => 'សៀមរាប', 'zone' => 'province'],
            ['code' => 'STG', 'name_en' => 'Stung Treng', 'name_km' => 'ស្ទឹងត្រែង', 'zone' => 'province'],
            ['code' => 'SVR', 'name_en' => 'Svay Rieng', 'name_km' => 'ស្វាយរៀង', 'zone' => 'province'],
            ['code' => 'TKO', 'name_en' => 'Takeo', 'name_km' => 'តាកែវ', 'zone' => 'province'],
            ['code' => 'TBK', 'name_en' => 'Tboung Khmum', 'name_km' => 'ត្បូងឃ្មុំ', 'zone' => 'province'],
        ];
    }

    /**
     * @return list<string>
     */
    public static function codes(): array
    {
        return array_column(self::all(), 'code');
    }

    /**
     * @return ?array{code: string, name_en: string, name_km: string, zone: string}
     */
    public static function find(string $code): ?array
    {
        $normalized = strtoupper(trim($code));

        foreach (self::all() as $province) {
            if ($province['code'] === $normalized) {
                return $province;
            }
        }

        return null;
    }
}
