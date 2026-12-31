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
        return $this->update($user, $tool);
    }
}