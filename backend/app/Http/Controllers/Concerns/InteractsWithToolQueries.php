<?php

namespace App\Http\Controllers\Concerns;

use App\Models\Tool;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

trait InteractsWithToolQueries
{
    protected const PER_PAGE = 12;

    protected function toolIndexQuery(User $user, array $filters): Builder
    {
        return Tool::query()
            ->visibleTo($user)
            ->when($filters['search'] ?? null, fn (Builder $query, string $search) => $query->where(fn (Builder $query) => $query->where('name', 'like', "%{$search}%")->orWhereHas('creator', fn (Builder $query) => $query->where('name', 'like', "%{$search}%"))))
            ->when($filters['role'] ?? null, fn (Builder $query, string $role) => $query->whereHas('roles', fn (Builder $query) => $query->where('name', $role)))
            ->when($filters['category'] ?? null, fn (Builder $query, int $category) => $query->whereHas('categories', fn (Builder $query) => $query->whereKey($category)));
    }

    protected function loadRelations(Tool $tool): Tool
    {
        return $tool->load(['categories', 'tags', 'roles', 'links', 'images', 'creator']);
    }
}