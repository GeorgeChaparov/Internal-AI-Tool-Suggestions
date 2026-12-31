<?php

namespace App\Policies;

use App\Models\Tag;
use App\Models\User;

class TagPolicy
{
    public function update(User $user, Tag $tag): bool
    {
        return $user->role?->name === 'owner';
    }

    public function delete(User $user, Tag $tag): bool
    {
        return $user->role?->name === 'owner';
    }
}