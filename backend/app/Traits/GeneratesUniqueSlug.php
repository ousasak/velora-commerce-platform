<?php

namespace App\Traits;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

/**
 * Generates unique URL slugs for Eloquent models without duplicating counter loops.
 */
trait GeneratesUniqueSlug
{
    /**
     * @param  class-string<Model>  $modelClass
     */
    protected function generateUniqueSlug(
        string $modelClass,
        string $value,
        string $fallback = 'item',
        ?int $ignoreId = null,
    ): string {
        $base = Str::slug($value) ?: $fallback;
        $slug = $base;
        $counter = 1;
        $usesSoftDeletes = in_array(SoftDeletes::class, class_uses_recursive($modelClass), true);

        while ($this->slugExists($modelClass, $slug, $usesSoftDeletes, $ignoreId)) {
            $slug = $base.'-'.$counter;
            $counter++;
        }

        return $slug;
    }

    /**
     * @param  class-string<Model>  $modelClass
     */
    private function slugExists(
        string $modelClass,
        string $slug,
        bool $usesSoftDeletes,
        ?int $ignoreId,
    ): bool {
        $query = $usesSoftDeletes ? $modelClass::withTrashed() : $modelClass::query();

        if ($ignoreId !== null) {
            $query->where('id', '!=', $ignoreId);
        }

        return $query->where('slug', $slug)->exists();
    }
}
