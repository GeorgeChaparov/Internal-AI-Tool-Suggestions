<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Concerns\InteractsWithToolQueries;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\RejectToolRequest;
use App\Http\Resources\ToolResource;
use App\Models\Role;
use App\Models\Tool;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\ToolCounts;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

class ToolController extends Controller
{
    use InteractsWithToolQueries;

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
            'sort' => ['nullable', 'in:newest,oldest'],
        ]);

        $sort = $filters['sort'] ?? null;

        $tools = $this->toolIndexQuery($request->user(), $filters)
            ->when($filters['status'] ?? null, fn (Builder $query, string $status) => $query->where('status', $status))
            ->with(['categories', 'tags', 'roles', 'links', 'images', 'creator'])
            ->when($sort === 'oldest', fn (Builder $query) => $query->orderBy('created_at'))
            ->when($sort !== 'oldest', fn (Builder $query) => $query->orderByDesc('created_at'))
            ->paginate(self::PER_PAGE)
            ->withQueryString();

        return ToolResource::collection($tools);
    }

    public function filterOptions(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:255'],
            'role' => ['nullable', 'string', 'exists:roles,name'],
            'category' => ['nullable', 'integer', 'exists:categories,id'],
            'status' => ['nullable', 'in:pending,approved,rejected'],
        ]);

        $user = $request->user();

        $statuses = $this->facetQuery($user, $filters, 'status')->distinct()->pluck('status');

        if (isset($filters['status'])) {
            $statuses->push($filters['status']);
        }

        $roles = Role::whereIn('id', DB::table('role_tool')
            ->whereIn('tool_id', $this->facetQuery($user, $filters, 'role')->select('id'))
            ->pluck('role_id'))
            ->orderBy('name')
            ->pluck('name');

        if (isset($filters['role'])) {
            $roles->push($filters['role']);
        }

        $categories = DB::table('category_tool')
            ->whereIn('tool_id', $this->facetQuery($user, $filters, 'category')->select('id'))
            ->distinct()
            ->pluck('category_id');

        if (isset($filters['category'])) {
            $categories->push((int) $filters['category']);
        }

        return response()->json([
            'data' => [
                'statuses' => $statuses->unique()->values()->all(),
                'roles' => $roles->unique()->values()->all(),
                'categories' => $categories->unique()->values()->all(),
            ],
        ]);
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

    private function facetQuery(User $user, array $filters, string $skip): Builder
    {
        $query = $this->toolIndexQuery($user, collect($filters)->except($skip)->all());

        if ($skip !== 'status' && isset($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        return $query;
    }
}