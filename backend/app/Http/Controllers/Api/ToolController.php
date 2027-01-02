<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Concerns\InteractsWithToolQueries;
use App\Http\Controllers\Controller;
use App\Http\Requests\Tool\StoreToolImageRequest;
use App\Http\Requests\Tool\StoreToolRequest;
use App\Http\Requests\Tool\UpdateToolRequest;
use App\Http\Resources\ToolImageResource;
use App\Http\Resources\ToolResource;
use App\Models\Role;
use App\Models\Tool;
use App\Models\ToolImage;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\ToolCounts;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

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
            'tags' => ['nullable', 'array'],
            'tags.*' => ['integer', 'exists:tags,id'],
            'sort' => ['nullable', 'in:newest,oldest'],
        ]);

        $sort = $filters['sort'] ?? null;

        $tools = $this->toolIndexQuery($request->user(), $filters)
            ->when($filters['tags'] ?? [], fn (Builder $query, array $tags) => $query->whereHas('tags', fn (Builder $query) => $query->whereIn('tags.id', $tags)))
            ->with(['categories', 'tags', 'roles', 'links', 'creator'])
            ->when($sort === 'newest', fn (Builder $query) => $query->orderByDesc('created_at'))
            ->when($sort === 'oldest', fn (Builder $query) => $query->orderBy('created_at'))
            ->when($sort === null, fn (Builder $query) => $query->orderBy('name'))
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
            'tags' => ['nullable', 'array'],
            'tags.*' => ['integer', 'exists:tags,id'],
        ]);

        $user = $request->user();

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

        $tags = DB::table('tag_tool')
            ->whereIn('tool_id', $this->facetQuery($user, $filters, 'tags')->select('id'))
            ->distinct()
            ->pluck('tag_id');

        foreach ($filters['tags'] ?? [] as $tagId) {
            $tags->push((int) $tagId);
        }

        return response()->json([
            'data' => [
                'roles' => $roles->unique()->values()->all(),
                'categories' => $categories->unique()->values()->all(),
                'tags' => $tags->unique()->values()->all(),
            ],
        ]);
    }

    public function store(StoreToolRequest $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validated();

        $tool = DB::transaction(function () use ($data, $user): Tool {
            $tool = Tool::create([
                'name' => $data['name'],
                'slug' => $this->uniqueSlug($data['name']),
                'url' => $data['url'],
                'docs_url' => $data['docs_url'] ?? null,
                'docs_markdown' => $data['docs_markdown'] ?? null,
                'description' => $data['description'],
                'usage' => $data['usage'],
                'examples' => $data['examples'] ?? null,
                'difficulty' => $data['difficulty'] ?? null,
                'status' => $user->role?->name === 'owner' ? 'approved' : 'pending',
                'created_by' => $user->id,
            ]);

            $this->syncRelations($tool, $data);

            return $tool;
        });

        $this->toolCounts->flush();

        $this->auditLogger->log(
            'tool_created',
            $user,
            $tool,
            ['name' => $tool->name, 'status' => $tool->status],
            $request->ip(),
        );

        return ToolResource::make($this->loadRelations($tool))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Request $request, Tool $tool): ToolResource
    {
        $this->abortUnlessVisible($request, $tool);

        return ToolResource::make($this->loadRelations($tool));
    }

    public function update(UpdateToolRequest $request, Tool $tool): ToolResource
    {
        $this->abortUnlessVisible($request, $tool);
        Gate::authorize('update', $tool);

        $user = $request->user();
        $data = $request->validated();
        $isOwner = $user->role?->name === 'owner';

        $tool = DB::transaction(function () use ($tool, $data, $isOwner): Tool {
            $attributes = [
                'name' => $data['name'],
                'slug' => $this->uniqueSlug($data['name'], $tool->id),
                'url' => $data['url'],
                'docs_url' => $data['docs_url'] ?? null,
                'docs_markdown' => $data['docs_markdown'] ?? null,
                'description' => $data['description'],
                'usage' => $data['usage'],
                'examples' => $data['examples'] ?? null,
                'difficulty' => $data['difficulty'] ?? null,
            ];

            if (! $isOwner && $tool->status === 'approved') {
                $attributes['status'] = 'pending';
            }

            $tool->update($attributes);
            $this->syncRelations($tool, $data);

            return $tool;
        });

        $this->toolCounts->flush();

        $this->auditLogger->log('tool_updated', $user, $tool, $tool->getChanges(), $request->ip());

        return ToolResource::make($this->loadRelations($tool));
    }

    public function destroy(Request $request, Tool $tool)
    {
        $this->abortUnlessVisible($request, $tool);
        Gate::authorize('delete', $tool);

        $tool->delete();

        $this->toolCounts->flush();

        $this->auditLogger->log('tool_deleted', $request->user(), $tool, ['name' => $tool->name], $request->ip());

        return response()->noContent();
    }

    public function storeImage(StoreToolImageRequest $request, Tool $tool): JsonResponse
    {
        $this->abortUnlessVisible($request, $tool);
        Gate::authorize('update', $tool);

        $user = $request->user();
        $isOwner = $user->role?->name === 'owner';
        $file = $request->file('image');

        $image = DB::transaction(function () use ($tool, $file, $isOwner): ToolImage {
            $image = $tool->images()->create([
                'path' => $file->storeAs('tools', Str::uuid().'.'.$file->guessExtension(), 'public'),
                'original_name' => $file->getClientOriginalName(),
                'sort_order' => (int) $tool->images()->max('sort_order') + 1,
            ]);

            if (! $isOwner && $tool->status === 'approved') {
                $tool->update(['status' => 'pending']);
            }

            return $image;
        });

        $this->toolCounts->flush();

        $this->auditLogger->log(
            'tool_image_uploaded',
            $user,
            $image,
            ['path' => $image->path, 'original_name' => $image->original_name],
            $request->ip(),
        );

        return ToolImageResource::make($image)->response()->setStatusCode(201);
    }

    public function destroyImage(Request $request, Tool $tool, ToolImage $image)
    {
        $this->abortUnlessVisible($request, $tool);
        Gate::authorize('update', $tool);

        abort_unless($image->tool_id === $tool->getKey(), 404);

        $image->delete();
        Storage::disk('public')->delete($image->path);

        $this->auditLogger->log('tool_image_deleted', $request->user(), $image, ['path' => $image->path], $request->ip());

        return response()->noContent();
    }

    private function syncRelations(Tool $tool, array $data): void
    {
        $tool->categories()->sync($data['categories']);
        $tool->roles()->sync($data['roles']);
        $tool->tags()->sync($data['tags'] ?? []);

        $tool->links()->delete();
        foreach ($data['links'] ?? [] as $link) {
            $tool->links()->create($link);
        }
    }

    private function abortUnlessVisible(Request $request, Tool $tool): void
    {
        abort_unless($request->user()->can('view', $tool), 404);
    }

    private function facetQuery(User $user, array $filters, string $skip): Builder
    {
        $query = $this->toolIndexQuery($user, collect($filters)->except($skip)->all());

        if ($skip !== 'tags' && ! empty($filters['tags'])) {
            $query->whereHas('tags', fn (Builder $query) => $query->whereIn('tags.id', $filters['tags']));
        }

        return $query;
    }

    private function uniqueSlug(string $name, ?int $exceptId = null): string
    {
        $base = Str::slug($name) ?: 'tool';
        $slug = $base;
        $suffix = 2;

        while (Tool::withTrashed()
            ->where('slug', $slug)
            ->when($exceptId !== null, fn (Builder $query) => $query->whereKeyNot($exceptId))
            ->exists()) {
            $slug = $base.'-'.$suffix;
            $suffix++;
        }

        return $slug;
    }
}