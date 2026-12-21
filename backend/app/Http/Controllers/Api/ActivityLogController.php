<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ActivityLogResource;
use App\Models\ActivityLog;
use App\Models\Group;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

class ActivityLogController extends Controller
{
    public function globalIndex(Request $request): AnonymousResourceCollection
    {
        $groupIds = $request->user()
            ->groups()
            ->pluck('groups.id')
            ->all();

        $query = ActivityLog::query()
            ->with(['actor', 'group:id,name'])
            ->orderByDesc('created_at')
            ->orderByDesc('id');

        if ($groupIds === []) {
            $query->whereRaw('1 = 0');
        } else {
            $query->whereIn('group_id', $groupIds);
        }

        $this->applyCategoryFilter($query, (string) $request->query('category', 'all'));

        $perPage = min(max((int) $request->query('per_page', 20), 1), 50);

        return ActivityLogResource::collection($query->paginate($perPage));
    }

    public function index(Request $request, Group $group): AnonymousResourceCollection
    {
        Gate::authorize('view', $group);

        $query = $group->activityLogs()
            ->with('actor')
            ->orderByDesc('created_at')
            ->orderByDesc('id');

        $this->applyCategoryFilter($query, (string) $request->query('category', 'all'));

        $perPage = min(max((int) $request->query('per_page', 20), 1), 50);

        return ActivityLogResource::collection($query->paginate($perPage));
    }

    private function applyCategoryFilter(Builder|HasMany $query, string $category): void
    {
        match ($category) {
            'expenses' => $query->where('action', 'like', 'expense.%'),
            'settlements' => $query->where('action', 'like', 'settlement.%'),
            'members' => $query->where('action', 'like', 'member.%'),
            default => null,
        };
    }
}
