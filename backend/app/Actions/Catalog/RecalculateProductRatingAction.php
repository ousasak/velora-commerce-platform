<?php

namespace App\Actions\Catalog;

use App\Models\Catalog\Product;
use App\Models\Catalog\Review;
use App\Support\CatalogCache;

/**
 * Recomputes a product's approved rating average and review count atomically.
 */
class RecalculateProductRatingAction
{
    public function execute(Product $product): void
    {
        $stats = Review::query()
            ->where('product_id', $product->id)
            ->approved()
            ->selectRaw('COUNT(*) as total_count, COALESCE(AVG(rating), 0) as avg_rating')
            ->first();

        $count = (int) ($stats?->total_count ?? 0);
        $avg = $count > 0 ? round((float) ($stats?->avg_rating ?? 0), 2) : 0.0;

        $product->update([
            'reviews_count' => $count,
            'average_rating' => $avg,
        ]);

        CatalogCache::bust();
    }

    /**
     * Build rating distribution summary from approved reviews only.
     *
     * @return array{average_rating: float, reviews_count: int, distribution: array<string, int>}
     */
    public function summaryForProduct(Product $product): array
    {
        $rows = Review::query()
            ->where('product_id', $product->id)
            ->approved()
            ->selectRaw('rating, COUNT(*) as cnt')
            ->groupBy('rating')
            ->pluck('cnt', 'rating')
            ->all();

        $distribution = [
            '5' => (int) ($rows[5] ?? $rows['5'] ?? 0),
            '4' => (int) ($rows[4] ?? $rows['4'] ?? 0),
            '3' => (int) ($rows[3] ?? $rows['3'] ?? 0),
            '2' => (int) ($rows[2] ?? $rows['2'] ?? 0),
            '1' => (int) ($rows[1] ?? $rows['1'] ?? 0),
        ];

        $total = array_sum($distribution);
        $weightedSum = ($distribution['5'] * 5)
            + ($distribution['4'] * 4)
            + ($distribution['3'] * 3)
            + ($distribution['2'] * 2)
            + $distribution['1'];

        return [
            'average_rating' => $total > 0 ? round($weightedSum / $total, 2) : 0.0,
            'reviews_count' => $total,
            'distribution' => $distribution,
        ];
    }
}
