<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

#[Fillable([
    'first_name',
    'last_name',
    'name',
    'email',
    'password',
    'locale',
    'default_currency',
    'email_notifications_enabled',
    'in_app_notifications_enabled',
    'password_changed_at',
])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'password_changed_at' => 'datetime',
            'email_notifications_enabled' => 'boolean',
            'in_app_notifications_enabled' => 'boolean',
        ];
    }

    public function groups(): BelongsToMany
    {
        return $this->belongsToMany(Group::class, 'group_members')
            ->using(GroupMember::class)
            ->withPivot(['id', 'role', 'joined_at'])
            ->withTimestamps();
    }

    public function groupMemberships(): HasMany
    {
        return $this->hasMany(GroupMember::class);
    }

    public function createdGroups(): HasMany
    {
        return $this->hasMany(Group::class, 'created_by');
    }

    public function sentGroupInvitations(): HasMany
    {
        return $this->hasMany(GroupInvitation::class, 'invited_by');
    }

    public function activityLogs(): HasMany
    {
        return $this->hasMany(ActivityLog::class, 'actor_id');
    }

    public function createdExpenses(): HasMany
    {
        return $this->hasMany(Expense::class, 'created_by');
    }

    public function expensePayments(): HasMany
    {
        return $this->hasMany(ExpensePayer::class);
    }

    public function expenseShares(): HasMany
    {
        return $this->hasMany(ExpenseShare::class);
    }

    public function sentSettlements(): HasMany
    {
        return $this->hasMany(Settlement::class, 'from_user_id');
    }

    public function receivedSettlements(): HasMany
    {
        return $this->hasMany(Settlement::class, 'to_user_id');
    }
}
