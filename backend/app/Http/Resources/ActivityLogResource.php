<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ActivityLogResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'group_id' => $this->group_id,
            'group' => $this->whenLoaded('group', fn () => $this->group ? [
                'id' => $this->group->id,
                'name' => $this->group->name,
            ] : null),
            'actor_id' => $this->actor_id,
            'actor' => $this->whenLoaded('actor', fn () => $this->actor ? [
                'id' => $this->actor->id,
                'name' => $this->actor->name,
                'first_name' => $this->actor->first_name,
                'last_name' => $this->actor->last_name,
            ] : null),
            'action' => $this->action,
            'category' => $this->resolveCategory($this->action),
            'subject_type' => $this->subject_type,
            'subject_id' => $this->subject_id,
            'metadata' => $this->metadata ?? [],
            'created_at' => $this->created_at?->toISOString(),
        ];
    }

    private function resolveCategory(string $action): string
    {
        if (str_starts_with($action, 'expense.')) {
            return 'expenses';
        }
        if (str_starts_with($action, 'settlement.')) {
            return 'settlements';
        }
        if (str_starts_with($action, 'member.')) {
            return 'members';
        }

        return 'group';
    }
}
