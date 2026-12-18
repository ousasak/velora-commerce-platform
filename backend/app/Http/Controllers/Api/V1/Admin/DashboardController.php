<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Services\Admin\DashboardOverviewService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function __construct(private readonly DashboardOverviewService $dashboardOverview) {}

    public function __invoke(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'period' => ['nullable', 'in:7d,30d,90d,365d'],
        ]);

        return ApiResponse::success(
            $this->dashboardOverview->execute((string) ($validated['period'] ?? '30d')),
            'Dashboard overview retrieved'
        );
    }
}
