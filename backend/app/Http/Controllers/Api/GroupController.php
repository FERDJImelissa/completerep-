<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Group\StoreGroupRequest;
use App\Http\Requests\Group\TransferAdminRequest;
use App\Http\Requests\Group\UpdateGroupRequest;
use App\Http\Resources\GroupResource;
use App\Models\Group;
use App\Models\GroupInvitation;
use App\Models\GroupMember;
use App\Models\User;
use App\Services\ActivityLogService;
use App\Services\GroupBalanceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class GroupController extends Controller
{
    public function __construct(
        private readonly ActivityLogService $activityLogService
    ) {}

    private function balanceService(): GroupBalanceService
    {
        return app(GroupBalanceService::class);
    }

    public function index(Request $request): AnonymousResourceCollection
    {
        $groups = $request->user()
            ->groups()
            ->with(['members', 'activeCodeInvitation'])
            ->withCount('members')
            ->orderByDesc('groups.created_at')
            ->get();

        return GroupResource::collection($groups);
    }

    public function store(StoreGroupRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $user = $request->user();

        $group = DB::transaction(function () use ($validated, $user): Group {
            $group = Group::create([
                'name' => trim($validated['name']),
                'description' => isset($validated['description'])
                    ? (trim($validated['description']) ?: null)
                    : null,
                'category' => $validated['category'] ?? 'Colocation',
                'currency' => $validated['currency'],
                'start_date' => $validated['start_date'] ?? null,
                'end_date' => $validated['end_date'] ?? null,
                'created_by' => $user->id,
            ]);

            GroupMember::create([
                'group_id' => $group->id,
                'user_id' => $user->id,
                'role' => GroupMember::ROLE_ADMIN,
                'joined_at' => now(),
            ]);

            GroupInvitation::create([
                'group_id' => $group->id,
                'invited_by' => $user->id,
                'code' => $this->generateUniqueInvitationCode(),
                'status' => GroupInvitation::STATUS_PENDING,
                'expires_at' => now()->addDays(7),
            ]);

            $this->activityLogService->log($group, $user, 'group.created', $group, [
                'name' => $group->name,
                'category' => $group->category,
                'currency' => $group->currency,
            ]);

            return $group;
        });

        $group->load(['members', 'activeCodeInvitation'])->loadCount('members');

        return (new GroupResource($group))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Group $group): GroupResource
    {
        Gate::authorize('view', $group);

        $group->load(['members', 'activeCodeInvitation'])->loadCount('members');

        return new GroupResource($group);
    }

    public function update(UpdateGroupRequest $request, Group $group): GroupResource
    {
        Gate::authorize('update', $group);

        $validated = $request->validated();
        $user = $request->user();

        DB::transaction(function () use ($group, $validated, $user): void {
            $payload = $validated;

            if (array_key_exists('name', $payload)) {
                $payload['name'] = trim($payload['name']);
            }

            if (array_key_exists('description', $payload)) {
                $payload['description'] = $payload['description'] !== null
                    ? (trim($payload['description']) ?: null)
                    : null;
            }

            $group->fill($payload);
            $dirty = $group->getDirty();
            $group->save();

            if ($dirty !== []) {
                $this->activityLogService->log($group, $user, 'group.updated', $group, [
                    'updated_fields' => array_keys($dirty),
                ]);
            }
        });

        $group->load(['members', 'activeCodeInvitation'])->loadCount('members');

        return new GroupResource($group);
    }

    public function destroy(Request $request, Group $group): JsonResponse|Response
    {
        Gate::authorize('delete', $group);

        if (
            $this->balanceService()->hasUnsettledBalances($group) ||
            $this->balanceService()->hasPendingSettlements($group)
        ) {
            return response()->json([
                'message' => 'Impossible de supprimer ce groupe tant qu\'il reste des soldes non réglés ou des remboursements en attente.',
            ], 422);
        }

        $user = $request->user();

        DB::transaction(function () use ($group, $user): void {
            $this->activityLogService->log($group, $user, 'group.deleted', $group, [
                'name' => $group->name,
            ]);

            $group->delete();
        });

        return response()->noContent();
    }

    public function leave(Request $request, Group $group): JsonResponse
    {
        Gate::authorize('leave', $group);

        $user = $request->user();
        $membership = $group->memberships()
            ->where('user_id', $user->id)
            ->firstOrFail();

        if (bccomp($this->balanceService()->getMemberNetBalanceDzd($group, $user), '0.00', 2) !== 0) {
            return response()->json([
                'message' => 'Impossible de quitter le groupe tant que votre solde n\'est pas réglé.',
            ], 422);
        }

        if ($this->balanceService()->hasMemberPendingSettlements($group, $user)) {
            return response()->json([
                'message' => 'Impossible de quitter le groupe tant que vous avez des remboursements en attente.',
            ], 422);
        }

        if ($membership->role === GroupMember::ROLE_ADMIN) {
            $otherMembersCount = $group->memberships()
                ->where('user_id', '!=', $user->id)
                ->count();

            $otherAdminsCount = $group->memberships()
                ->where('role', GroupMember::ROLE_ADMIN)
                ->where('user_id', '!=', $user->id)
                ->count();

            if ($otherMembersCount > 0 && $otherAdminsCount === 0) {
                return response()->json([
                    'message' => 'Vous devez transférer votre rôle d\'administrateur à un autre membre avant de quitter le groupe.',
                ], 422);
            }

            if (
                $otherMembersCount === 0 &&
                ($this->balanceService()->hasUnsettledBalances($group) ||
                $this->balanceService()->hasPendingSettlements($group))
            ) {
                return response()->json([
                    'message' => 'Impossible de quitter ce groupe tant qu\'il reste des soldes non réglés ou des remboursements en attente.',
                ], 422);
            }
        }

        DB::transaction(function () use ($group, $membership, $user): void {
            $membership->delete();

            $remainingMembers = $group->memberships()->count();
            if ($remainingMembers === 0) {
                $group->delete();

                return;
            }

            $this->activityLogService->log($group, $user, 'member.left', $user, [
                'user_name' => $user->name,
            ]);
        });

        return response()->json([
            'message' => 'Vous avez quitté le groupe.',
        ]);
    }

    public function removeMember(Request $request, Group $group, User $user): JsonResponse
    {
        Gate::authorize('removeMember', $group);

        $actor = $request->user();

        if ($actor->id === $user->id) {
            return response()->json([
                'message' => 'Utilisez l\'action de départ du groupe après avoir transféré votre rôle d\'administrateur.',
            ], 422);
        }

        $membership = $group->memberships()
            ->where('user_id', $user->id)
            ->first();

        if (! $membership) {
            return response()->json([
                'message' => 'Cet utilisateur ne fait pas partie du groupe.',
            ], 404);
        }

        if (bccomp($this->balanceService()->getMemberNetBalanceDzd($group, $user), '0.00', 2) !== 0) {
            return response()->json([
                'message' => 'Impossible de retirer ce membre tant que son solde n\'est pas réglé.',
            ], 422);
        }

        if ($this->balanceService()->hasMemberPendingSettlements($group, $user)) {
            return response()->json([
                'message' => 'Impossible de retirer ce membre tant qu\'il a des remboursements en attente.',
            ], 422);
        }

        DB::transaction(function () use ($group, $membership, $actor, $user): void {
            $membership->delete();

            $this->activityLogService->log($group, $actor, 'member.removed', $user, [
                'removed_user_id' => $user->id,
                'removed_user_name' => $user->name,
            ]);
        });

        $group->load(['members', 'activeCodeInvitation'])->loadCount('members');

        return (new GroupResource($group))->response();
    }

    public function transferAdmin(TransferAdminRequest $request, Group $group): JsonResponse
    {
        Gate::authorize('transferAdmin', $group);

        $actor = $request->user();
        $newAdminId = (int) $request->validated('new_admin_id');

        if ($newAdminId === $actor->id) {
            return response()->json([
                'message' => 'Vous êtes déjà administrateur de ce groupe.',
            ], 422);
        }

        $targetMembership = $group->memberships()
            ->where('user_id', $newAdminId)
            ->first();

        if (! $targetMembership) {
            return response()->json([
                'message' => 'Le membre sélectionné ne fait pas partie de ce groupe.',
            ], 422);
        }

        $currentMembership = $group->memberships()
            ->where('user_id', $actor->id)
            ->firstOrFail();

        $newAdmin = User::findOrFail($newAdminId);

        DB::transaction(function () use ($group, $currentMembership, $targetMembership, $actor, $newAdmin): void {
            $targetMembership->update(['role' => GroupMember::ROLE_ADMIN]);
            $currentMembership->update(['role' => GroupMember::ROLE_MEMBER]);

            $this->activityLogService->log($group, $actor, 'member.role_transferred', $newAdmin, [
                'from_user_id' => $actor->id,
                'to_user_id' => $newAdmin->id,
                'to_user_name' => $newAdmin->name,
            ]);
        });

        $group->load(['members', 'activeCodeInvitation'])->loadCount('members');

        return (new GroupResource($group))->response();
    }

    private function generateUniqueInvitationCode(): string
    {
        $alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
        $maxIndex = strlen($alphabet) - 1;

        do {
            $suffix = '';
            for ($i = 0; $i < 6; $i++) {
                $suffix .= $alphabet[random_int(0, $maxIndex)];
            }
            $code = 'COLOC-'.$suffix;
        } while (GroupInvitation::where('code', $code)->exists());

        return $code;
    }
}
