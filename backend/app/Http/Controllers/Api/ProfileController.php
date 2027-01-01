<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ToolResource;
use App\Models\Tool;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProfileController extends Controller
{
    public function tools(Request $request): JsonResponse
    {
        $user = $request->user();

        $tools = Tool::query()
            ->visibleTo($user)
            ->where('created_by', $user->id)
            ->with(['categories', 'tags', 'roles', 'links', 'creator'])
            ->orderByDesc('created_at')
            ->get();

        return response()->json([
            'data' => ToolResource::collection($tools),
        ]);
    }
}