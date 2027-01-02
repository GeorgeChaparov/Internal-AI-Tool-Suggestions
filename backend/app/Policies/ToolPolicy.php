<?php

namespace App\Policies;

use App\Models\Tool;
use App\Models\User;

class ToolPolicy
{
    public function view(User $user, Tool $tool): bool
    {
        return Tool::query()->visibleTo($user)->whereKey($tool->getKey())->exists();
    }

    public function update(User $user, Tool $tool): bool
    {
        return $user->role?->name === 'owner' || $tool->created_by === $user->id;
    }

    public function delete(User $user, Tool $tool): bool
    {
        if ($user->role?->name === 'owner') {
            return true;
        }

        return $tool->created_by === $user->id
            && in_array($tool->status, ['pending', 'rejected'], true);
    }
}