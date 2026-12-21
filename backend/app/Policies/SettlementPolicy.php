<?php

namespace App\Policies;

use App\Models\Group;
use App\Models\Settlement;
use App\Models\User;

class SettlementPolicy
{
    public function viewAny(User $user, Group $group): bool
    {
        return $group->hasMember($user);
    }

    public function create(User $user, Group $group): bool
    {
        return $group->hasMember($user);
    }

    public function respond(User $user, Settlement $settlement): bool
    {
        return $settlement->group->hasMember($user) && $settlement->to_user_id === $user->id;
    }
}
