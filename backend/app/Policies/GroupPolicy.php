<?php

namespace App\Policies;

use App\Models\Group;
use App\Models\User;

class GroupPolicy
{
    public function view(User $user, Group $group): bool
    {
        return $group->hasMember($user);
    }

    public function update(User $user, Group $group): bool
    {
        return $group->isAdmin($user);
    }

    public function delete(User $user, Group $group): bool
    {
        return $group->isAdmin($user);
    }

    public function removeMember(User $user, Group $group): bool
    {
        return $group->isAdmin($user);
    }

    public function transferAdmin(User $user, Group $group): bool
    {
        return $group->isAdmin($user);
    }

    public function leave(User $user, Group $group): bool
    {
        return $group->hasMember($user);
    }
}
