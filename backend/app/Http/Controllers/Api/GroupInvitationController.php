<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Group\JoinGroupByCodeRequest;
use App\Http\Resources\GroupResource;
use App\Models\Group;
use App\Models\GroupInvitation;
use App\Models\GroupMember;
use App\Notifications\ColocNotification;
use App\Services\ActivityLogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;

class GroupInvitationController extends Controller
{
    public function __construct(
        private readonly ActivityLogService $activityLogService
    ) {}

    public function joinByCode(JoinGroupByCodeRequest $request): JsonResponse
    {
        $user = $request->user();
        $normalizedCode = Str::upper(trim((string) $request->validated('code')));

        $invitation = GroupInvitation::with('group')
            ->where('code', $normalizedCode)
            ->first();

        if (! $invitation || ! $invitation->group) {
            return response()->json([
                'message' => 'Ce code d\'invitation est invalide.',
            ], 404);
        }

        if (
            $invitation->status === GroupInvitation::STATUS_EXPIRED ||
            ($invitation->expires_at && $invitation->expires_at->isPast())
        ) {
            if ($invitation->status === GroupInvitation::STATUS_PENDING) {
                $invitation->update(['status' => GroupInvitation::STATUS_EXPIRED]);
            }

            return response()->json([
                'message' => 'Ce code d\'invitation a expiré.',
            ], 422);
        }

        if (! in_array($invitation->status, [GroupInvitation::STATUS_PENDING, GroupInvitation::STATUS_ACCEPTED], true)) {
            return response()->json([
                'message' => 'Cette invitation n\'est plus valide.',
            ], 422);
        }

        $group = $invitation->group;

        $alreadyMember = DB::transaction(function () use ($group, $invitation, $user): bool {
            $lockedGroup = Group::query()->whereKey($group->id)->lockForUpdate()->firstOrFail();

            if ($lockedGroup->hasMember($user)) {
                return true;
            }

            GroupMember::create([
                'group_id' => $lockedGroup->id,
                'user_id' => $user->id,
                'role' => GroupMember::ROLE_MEMBER,
                'joined_at' => now(),
            ]);

            $this->activityLogService->log($lockedGroup, $user, 'member.joined', $user, [
                'user_name' => $user->name,
                'via' => 'invitation_code',
                'invitation_id' => $invitation->id,
            ]);

            return false;
        });

        if ($alreadyMember) {
            return response()->json([
                'message' => 'Vous êtes déjà membre de ce groupe.',
            ], 422);
        }

        $group->load(['members', 'activeCodeInvitation'])->loadCount('members');

        $recipients = $group->members
            ->where('id', '!=', $user->id)
            ->filter(fn ($member): bool => (bool) ($member->in_app_notifications_enabled ?? true));
        if ($recipients->isNotEmpty()) {
            Notification::send(
                $recipients,
                new ColocNotification(
                    title: 'Nouveau membre',
                    message: "{$user->name} a rejoint le groupe « {$group->name} ».",
                    type: 'member.joined',
                    groupId: $group->id,
                    resourceType: 'group',
                    resourceId: $group->id,
                )
            );
        }

        return response()->json([
            'message' => 'Vous avez rejoint le groupe avec succès !',
            'data' => new GroupResource($group),
        ]);
    }
}
