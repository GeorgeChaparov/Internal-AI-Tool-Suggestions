<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\RejectToolRequest;
use App\Http\Resources\ToolResource;
use App\Models\Tool;
use App\Services\AuditLogger;
use App\Services\ToolCounts;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ToolController extends Controller
{
    private const PER_PAGE = 12;

    public function __construct(
        private readonly AuditLogger $auditLogger,
        private readonly ToolCounts $toolCounts,
    ) {
    }

    public function index(Request $request): AnonymousResourceCollection
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'role' => ['nullable', 'string', 'exists:roles,name'],
            'category' => ['nullable', 'integer', 'exists:categories,id'],
            'status' => ['nullable', 'in:pending,approved,rejected'],
        ]);

        $tools = Tool::query()
            ->visibleTo($request->user())
            ->when($filters['search'] ?? null, fn (Builder $query, string $search) => $query->where('name', 'like', "%{$search}%"))
            ->when($filters['role'] ?? null, fn (Builder $query, string $role) => $query->whereHas('roles', fn (Builder $query) => $query->where('name', $role)))
            ->when($filters['category'] ?? null, fn (Builder $query, int $category) => $query->whereHas('categories', fn (Builder $query) => $query->whereKey($category)))
            ->when($filters['status'] ?? null, fn (Builder $query, string $status) => $query->where('status', $status))
            ->with(['categories', 'tags', 'roles', 'links', 'images', 'creator'])
            ->orderByDesc('created_at')
            ->paginate(self::PER_PAGE)
            ->withQueryString();

        return ToolResource::collection($tools);
    }

    public function approve(Request $request, Tool $tool): ToolResource
    {
        $user = $request->user();

        $tool->update([
            'status' => 'approved',
            'rejection_reason' => null,
            'reviewed_by' => $user->id,
            'reviewed_at' => now(),
        ]);

        $this->toolCounts->flush();

        $this->auditLogger->log('tool_approved', $user, $tool, ['status' => 'approved'], $request->ip());

        return ToolResource::make($this->loadRelations($tool));
    }

    public function reject(RejectToolRequest $request, Tool $tool): ToolResource
    {
        $user = $request->user();
        $reason = $request->validated('reason');

        $tool->update([
            'status' => 'rejected',
            'rejection_reason' => $reason,
            'reviewed_by' => $user->id,
            'reviewed_at' => now(),
        ]);

        $this->toolCounts->flush();

        $this->auditLogger->log('tool_rejected', $user, $tool, ['status' => 'rejected', 'reason' => $reason], $request->ip());

        return ToolResource::make($this->loadRelations($tool));
    }

    private function loadRelations(Tool $tool): Tool
    {
        return $tool->load(['categories', 'tags', 'roles', 'links', 'images', 'creator']);
    }
}