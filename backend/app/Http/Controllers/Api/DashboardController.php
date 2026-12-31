<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ToolCounts;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    public function __construct(private readonly ToolCounts $toolCounts)
    {
    }

    public function show(): JsonResponse
    {
        $counts = $this->toolCounts->byStatus();

        return response()->json([
            'data' => [
                'pending' => $counts['pending'],
                'approved' => $counts['approved'],
                'rejected' => $counts['rejected'],
                'total' => $counts['pending'] + $counts['approved'] + $counts['rejected'],
            ],
        ]);
    }
}