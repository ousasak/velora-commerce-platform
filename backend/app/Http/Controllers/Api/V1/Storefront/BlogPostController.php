<?php

namespace App\Http\Controllers\Api\V1\Storefront;

use App\Http\Controllers\Controller;
use App\Http\Resources\Storefront\BlogPostResource;
use App\Models\Site\BlogPost;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BlogPostController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $perPage = min(48, max(1, (int) $request->integer('per_page', 12)));
        $page = max(1, (int) $request->integer('page', 1));

        $paginator = BlogPost::query()
            ->published()
            ->when($request->filled('category'), fn ($q) => $q->where('category', $request->string('category')))
            ->orderByDesc('published_at')
            ->paginate($perPage, ['*'], 'page', $page);

        return ApiResponse::success([
            'items' => BlogPostResource::collection($paginator->items())->resolve(),
            'meta' => [
                'total' => $paginator->total(),
                'last_page' => $paginator->lastPage(),
                'current_page' => $paginator->currentPage(),
                'per_page' => $paginator->perPage(),
            ],
        ], 'Blog posts retrieved');
    }

    public function show(string $slug): JsonResponse
    {
        $post = BlogPost::query()->published()->where('slug', $slug)->first();

        if (! $post) {
            return ApiResponse::error('Blog post not found', 404);
        }

        $related = BlogPost::query()
            ->published()
            ->where('id', '!=', $post->id)
            ->when($post->category, fn ($q) => $q->where('category', $post->category))
            ->orderByDesc('published_at')
            ->limit(4)
            ->get();

        return ApiResponse::success([
            'post' => (new BlogPostResource($post))->resolve(),
            'related' => BlogPostResource::collection($related)->resolve(),
        ], 'Blog post retrieved');
    }
}
