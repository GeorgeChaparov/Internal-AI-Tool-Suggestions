<?php

namespace App\Models;

use Database\Factories\ToolFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

#[Fillable([
    'name',
    'slug',
    'url',
    'docs_url',
    'docs_markdown',
    'description',
    'usage',
    'examples',
    'difficulty',
    'status',
    'rejection_reason',
    'created_by',
    'reviewed_by',
    'reviewed_at',
])]
class Tool extends Model
{
    /** @use HasFactory<ToolFactory> */
    use HasFactory, SoftDeletes;

    protected function casts(): array
    {
        return [
            'reviewed_at' => 'datetime',
        ];
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function categories(): BelongsToMany
    {
        return $this->belongsToMany(Category::class);
    }

    public function tags(): BelongsToMany
    {
        return $this->belongsToMany(Tag::class);
    }

    public function roles(): BelongsToMany
    {
        return $this->belongsToMany(Role::class);
    }

    public function links(): HasMany
    {
        return $this->hasMany(ToolLink::class);
    }

    public function images(): HasMany
    {
        return $this->hasMany(ToolImage::class);
    }

    public function scopeVisibleTo(Builder $query, User $user): Builder
    {
        if ($user->role?->name === 'owner') {
            return $query;
        }

        return $query->where(function (Builder $query) use ($user): void {
            $query->where('status', 'approved')
                ->orWhere(function (Builder $query) use ($user): void {
                    $query->where('created_by', $user->id)
                        ->whereIn('status', ['pending', 'rejected']);
                });
        });
    }
}