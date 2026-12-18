<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Services\Order\ProductSalesReportService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReportController extends Controller
{
    public function __construct(private readonly ProductSalesReportService $reportService) {}

    public function products(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'period' => ['nullable', 'in:7d,30d,90d,365d,all,custom'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
            'category_id' => ['nullable', 'integer'],
            'brand_id' => ['nullable', 'integer'],
            'search' => ['nullable', 'string', 'max:120'],
            'status' => ['nullable', 'in:all,active,inactive,low_stock,out_of_stock,featured'],
            'sales' => ['nullable', 'in:all,with,without'],
            'sort' => ['nullable', 'in:revenue,units,orders,stock,price,name,margin'],
            'direction' => ['nullable', 'in:asc,desc'],
            'per_page' => ['nullable', 'integer', 'min:5', 'max:100'],
        ]);

        return ApiResponse::success(
            $this->reportService->execute($validated),
            'Product report retrieved'
        );
    }
}
