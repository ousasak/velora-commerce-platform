<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Actions\Admin\Category\SaveCategoryAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreCategoryRequest;
use App\Http\Requests\Admin\UpdateCategoryRequest;
use App\Http\Resources\Admin\CategoryResource;
use App\Models\Auth\User;
use App\Models\Catalog\Category;
use App\Support\ApiResponse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CategoryController extends Controller
{
    public function __construct(
        private readonly SaveCategoryAction $saveCategory,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $search = trim((string) $request->query('search', ''));
        $perPage = min(max((int) $request->query('per_page', 15), 5), 100);

        $query = Category::query()
            ->with(['parent:id,name,slug'])
            ->withCount(['products', 'children'])
            ->orderBy('sort_order')
            ->orderBy('name');

        if ($search !== '') {
            $like = DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';
            $query->where(function (Builder $builder) use ($search, $like): void {
                $builder
                    ->where('name', $like, "%{$search}%")
                    ->orWhere('slug', $like, "%{$search}%");
            });
        }

        if ($request->filled('is_active')) {
            $query->where('is_active', filter_var($request->query('is_active'), FILTER_VALIDATE_BOOLEAN));
        }

        if ($request->filled('parent_id')) {
            $query->where('parent_id', (int) $request->query('parent_id'));
        }

        $paginator = $query->paginate($perPage);

        return ApiResponse::success([
            'items' => CategoryResource::collection($paginator->items())->resolve(),
            'meta' => [
                'current_page' => $paginator->currentPage(),
                'last_page' => $paginator->lastPage(),
                'per_page' => $paginator->perPage(),
                'total' => $paginator->total(),
            ],
        ], 'Categories retrieved');
    }

    public function store(StoreCategoryRequest $request): JsonResponse
    {
        /** @var User $admin */
        $admin = $request->user('api');
        $category = $this->saveCategory->create($request->validated(), $admin, $request->ip());

        return ApiResponse::success([
            'category' => new CategoryResource($category),
        ], 'Category created', 201);
    }

    public function show(Category $category): JsonResponse
    {
        $category->load(['parent:id,name,slug'])->loadCount(['products', 'children']);

        return ApiResponse::success([
            'category' => new CategoryResource($category),
        ], 'Category retrieved');
    }

    public function update(UpdateCategoryRequest $request, Category $category): JsonResponse
    {
        /** @var User $admin */
        $admin = $request->user('api');
        $updated = $this->saveCategory->update($category, $request->validated(), $admin, $request->ip());

        return ApiResponse::success([
            'category' => new CategoryResource($updated),
        ], 'Category updated');
    }

    public function destroy(Request $request, Category $category): JsonResponse
    {
        /** @var User $admin */
        $admin = $request->user('api');
        $this->saveCategory->delete($category, $admin, $request->ip());

        return ApiResponse::success(null, 'Category deleted');
    }
}
