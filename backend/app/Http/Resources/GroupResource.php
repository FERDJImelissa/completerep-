<?php

namespace App\Http\Resources;

use App\Models\GroupMember;
use App\Models\User;
use App\Services\GroupBalanceService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Str;

class GroupResource extends JsonResource
{
    private const TONES = ['teal', 'slate', 'amber', 'green'];

    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $authUser = $request->user();
        $members = $this->whenLoaded('members', fn () => $this->members, collect());

        $currentMembership = $authUser
            ? $members->firstWhere('id', $authUser->id)?->pivot
            : null;

        $activeInvitation = $this->relationLoaded('activeCodeInvitation')
            ? $this->activeCodeInvitation
            : null;

        $balanceDzd = '0.00';
        if ($this->offsetExists('computed_user_balance_dzd')) {
            $balanceDzd = bcadd((string) $this->getAttribute('computed_user_balance_dzd'), '0.00', 2);
        } elseif ($authUser !== null) {
            $balanceDzd = app(GroupBalanceService::class)->getMemberNetBalanceDzd($this->resource, $authUser);
        }

        return [
            'id' => $this->id,
            'name' => $this->name,
            'description' => $this->description ?? '',
            'category' => $this->category,
            'currency' => $this->currency,
            'start_date' => $this->start_date?->format('Y-m-d') ?? '',
            'end_date' => $this->end_date?->format('Y-m-d') ?? '',
            'created_by' => $this->created_by,
            'current_user_role' => $currentMembership?->role ?? GroupMember::ROLE_MEMBER,
            'invitation_code' => $activeInvitation?->code,
            'invitation_status' => $activeInvitation?->status,
            'invitation_expires_at' => $activeInvitation?->expires_at?->toISOString(),
            'membersCount' => $this->members_count ?? $members->count(),
            'members' => $members->values()->map(function (User $member, int $index): array {
                return [
                    'id' => $member->id,
                    'first_name' => $member->first_name,
                    'last_name' => $member->last_name,
                    'name' => $member->name,
                    'email' => $member->email,
                    'role' => $member->pivot?->role ?? GroupMember::ROLE_MEMBER,
                    'joined_at' => $member->pivot?->joined_at?->toISOString(),
                    'initials' => $this->makeInitials($member),
                    'tone' => self::TONES[$index % count(self::TONES)],
                ];
            }),
            'balance_dzd' => $balanceDzd,
            'balance' => (float) $balanceDzd,
            'tone' => $this->resolveTone($this->category),
            'icon' => $this->resolveIcon($this->category),
            'createdAt' => $this->created_at?->format('Y-m-d'),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }

    private function makeInitials(User $user): string
    {
        $first = Str::upper(Str::substr((string) ($user->first_name ?: $user->name), 0, 1));
        $last = Str::upper(Str::substr((string) $user->last_name, 0, 1));

        return trim($first.$last) ?: 'U';
    }

    private function resolveTone(string $category): string
    {
        return match ($category) {
            'Voyage' => 'teal',
            'Études' => 'amber',
            default => 'slate',
        };
    }

    private function resolveIcon(string $category): string
    {
        return match ($category) {
            'Voyage' => 'plane',
            'Études' => 'book',
            default => 'home',
        };
    }
}
