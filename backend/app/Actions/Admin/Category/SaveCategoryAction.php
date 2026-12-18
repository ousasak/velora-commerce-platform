<?php

namespace App\Actions\Admin\Category;

use App\Models\Admin\AdminActivityLog;
use App\Models\Auth\User;
use App\Models\Catalog\Category;
use App\Support\CatalogCache;
use App\Traits\GeneratesUniqueSlug;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Safely creates, updates, and deletes categories while preserving product integrity.
 */
class SaveCategoryAction
{
    use GeneratesUniqueSlug;

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(array $data, User $admin, ?string $ipAddress = null): Category
    {
        $data['slug'] = filled($data['slug'] ?? null)
            ? strtolower(trim((string) $data['slug']))
            : $this->generateUniqueSlug(Category::class, (string) $data['name'], 'category');
        $data['is_active'] = $data['is_active'] ?? true;
        $data['sort_order'] = $data['sort_order'] ?? 0;

        $category = DB::transaction(function () use ($data, $admin, $ipAddress): Category {
            $category = Category::query()->create($data);

            AdminActivityLog::query()->create([
                'user_id' => $admin->id,
                'action' => 'category.created',
                'subject_type' => Category::class,
                'subject_id' => $category->id,
                'properties' => [
                    'name' => $category->name,
                    'slug' => $category->slug,
                ],
                'ip_address' => $ipAddress,
            ]);

            return $category;
        });

        CatalogCache::bust();

        return $category->load(['parent:id,name,slug'])->loadCount(['products', 'children']);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(Category $category, array $data, User $admin, ?string $ipAddress = null): Category
    {
        if (array_key_exists('parent_id', $data) && $data['parent_id'] !== null) {
            $this->assertValidParent($category, (int) $data['parent_id']);
        }

        if (array_key_exists('slug', $data)) {
            $data['slug'] = filled($data['slug'])
                ? strtolower(trim((string) $data['slug']))
                : $this->generateUniqueSlug(
                    Category::class,
                    (string) ($data['name'] ?? $category->name),
                    'category',
                    $category->id
                );
        }

        DB::transaction(function () use ($category, $data, $admin, $ipAddress): void {
            $category->update($data);

            AdminActivityLog::query()->create([
                'user_id' => $admin->id,
                'action' => 'category.updated',
                'subject_type' => Category::class,
                'subject_id' => $category->id,
                'properties' => [
                    'name' => $category->name,
                    'slug' => $category->slug,
                    'is_active' => (bool) $category->is_active,
                ],
                'ip_address' => $ipAddress,
            ]);
        });

        CatalogCache::bust();

        return $category->fresh(['parent:id,name,slug'])->loadCount(['products', 'children']);
    }

    public function delete(Category $category, User $admin, ?string $ipAddress = null): void
    {
        DB::transaction(function () use ($category, $admin, $ipAddress): void {
            /** @var Category $locked */
            $locked = Category::query()
                ->where('id', $category->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($locked->products()->exists()) {
                throw ValidationException::withMessages([
                    'category' => ['Cannot delete a category that still has linked products. Reassign products first.'],
                ]);
            }

            if ($locked->children()->exists()) {
                throw ValidationException::withMessages([
                    'category' => ['Cannot delete a category that has child categories.'],
                ]);
            }

            AdminActivityLog::query()->create([
                'user_id' => $admin->id,
                'action' => 'category.deleted',
                'subject_type' => Category::class,
                'subject_id' => $locked->id,
                'properties' => [
                    'name' => $locked->name,
                    'slug' => $locked->slug,
                ],
                'ip_address' => $ipAddress,
            ]);

            $locked->delete();
        });

        CatalogCache::bust();
    }

    private function assertValidParent(Category $category, int $parentId): void
    {
        if ($parentId === (int) $category->id) {
            throw ValidationException::withMessages([
                'parent_id' => ['A category cannot be its own parent.'],
            ]);
        }

        // Walk ancestors up from candidate parent to detect any cycle
        $visited = [$category->id];
        $cursorId = $parentId;
        while ($cursorId !== null) {
            if (in_array($cursorId, $visited, true)) {
                throw ValidationException::withMessages([
                    'parent_id' => ['Invalid parent selection creates a category hierarchy cycle.'],
                ]);
            }
            $visited[] = $cursorId;
            $cursorId = Category::query()->where('id', $cursorId)->value('parent_id');
            $cursorId = $cursorId !== null ? (int) $cursorId : null;
        }
    }
}
