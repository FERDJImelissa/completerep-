<?php

namespace App\Policies;

use App\Models\Expense;
use App\Models\Group;
use App\Models\User;

class ExpensePolicy
{
    public function viewAny(User $user, Group $group): bool
    {
        return $group->hasMember($user);
    }

    public function view(User $user, Expense $expense): bool
    {
        return $expense->group->hasMember($user);
    }

    public function create(User $user, Group $group): bool
    {
        return $group->hasMember($user);
    }

    public function update(User $user, Expense $expense): bool
    {
        if (! $expense->group->hasMember($user)) {
            return false;
        }

        if ($expense->created_by === $user->id || $expense->group->isAdmin($user)) {
            return true;
        }

        return $expense->payers()->where('user_id', $user->id)->exists();
    }

    public function delete(User $user, Expense $expense): bool
    {
        return $this->update($user, $expense);
    }
}
