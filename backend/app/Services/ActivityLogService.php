<?php

namespace App\Services;

use App\Models\ActivityLog;
use App\Models\Group;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;

class ActivityLogService
{
    /**
     * Record an important group action in activity_logs.
     *
     * @param  array<string, mixed>|null  $metadata
     */
    public function log(
        Group $group,
        ?User $actor,
        string $action,
        ?Model $subject = null,
        ?array $metadata = null
    ): ActivityLog {
        return ActivityLog::create([
            'group_id' => $group->id,
            'actor_id' => $actor?->id,
            'action' => $action,
            'subject_type' => $subject ? class_basename($subject) : null,
            'subject_id' => $subject?->getKey(),
            'metadata' => $metadata,
            'created_at' => now(),
        ]);
    }
}
