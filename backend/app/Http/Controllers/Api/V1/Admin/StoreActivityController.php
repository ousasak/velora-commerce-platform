<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Actions\Site\CreateStoreActivityAction;
use App\Actions\Site\DeleteStoreActivityAction;
use App\Actions\Site\ReorderStoreActivitiesAction;
use App\Actions\Site\UpdateStoreActivityAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\ReorderStoreActivitiesRequest;
use App\Http\Requests\Admin\StoreStoreActivityRequest;
use App\Http\Requests\Admin\UpdateStoreActivityRequest;
use App\Http\Resources\Site\StoreActivityResource;
use App\Models\Site\StoreActivity;
use App\Services\Site\AdminSiteAuditService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StoreActivityController extends Controller
{
    public function __construct(
        private readonly CreateStoreActivityAction $createActivity,
        private readonly UpdateStoreActivityAction $updateActivity,
        private readonly DeleteStoreActivityAction $deleteActivity,
        private readonly ReorderStoreActivitiesAction $reorderActivities,
        private readonly AdminSiteAuditService $audit,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $query = StoreActivity::query()->orderBy('sort_order')->orderBy('id');

        $search = trim((string) $request->query('search', ''));
        if ($search !== '') {
            $like = '%'.$search.'%';
            $query->where(function ($builder) use ($like): void {
                $builder
                    ->where('title_en', 'like', $like)
                    ->orWhere('title_km', 'like', $like)
                    ->orWhere('location', 'like', $like)
                    ->orWhere('description_en', 'like', $like)
                    ->orWhere('description_km', 'like', $like);
            });
        }

        $type = trim((string) $request->query('activity_type', ''));
        if ($type !== '') {
            $query->where('activity_type', $type);
        }

        $isActive = $request->query('is_active');
        if ($isActive !== null && $isActive !== '') {
            $parsed = filter_var($isActive, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
            if ($parsed !== null) {
                $query->where('is_active', $parsed);
            }
        }

        $activities = $query->get();

        return ApiResponse::success([
            'activities' => StoreActivityResource::collection($activities)->resolve(),
        ], 'Store activities retrieved');
    }

    public function store(StoreStoreActivityRequest $request): JsonResponse
    {
        $activity = $this->createActivity->execute($request->validated());
        $this->audit->record($request, 'store_activity.created', 'store_activity', $activity->id);

        return ApiResponse::success([
            'activity' => (new StoreActivityResource($activity))->resolve(),
        ], 'Store activity created', 201);
    }

    public function update(UpdateStoreActivityRequest $request, StoreActivity $activity): JsonResponse
    {
        $updated = $this->updateActivity->execute($activity, $request->validated());
        $this->audit->record($request, 'store_activity.updated', 'store_activity', $updated->id);

        return ApiResponse::success([
            'activity' => (new StoreActivityResource($updated))->resolve(),
        ], 'Store activity updated');
    }

    public function destroy(Request $request, StoreActivity $activity): JsonResponse
    {
        $activityId = $activity->id;
        $this->deleteActivity->execute($activity);
        $this->audit->record($request, 'store_activity.deleted', 'store_activity', $activityId);

        return ApiResponse::success(null, 'Store activity deleted');
    }

    public function reorder(ReorderStoreActivitiesRequest $request): JsonResponse
    {
        /** @var list<int> $ids */
        $ids = array_map('intval', $request->validated('ids'));
        $activities = $this->reorderActivities->execute($ids);
        $this->audit->record($request, 'store_activity.reordered', 'store_activity');

        return ApiResponse::success([
            'activities' => StoreActivityResource::collection($activities)->resolve(),
        ], 'Store activities reordered');
    }
}
