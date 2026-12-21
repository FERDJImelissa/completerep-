<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\DeleteAccountRequest;
use App\Http\Requests\Settings\UpdatePreferencesRequest;
use App\Models\GroupMember;
use App\Services\ActivityLogService;
use App\Services\GroupBalanceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class SettingsController extends Controller
{
    public function __construct(
        private readonly GroupBalanceService $balanceService,
        private readonly ActivityLogService $activityLogService
    ) {}

    public function show(Request $request): JsonResponse
    {
        $user = $request->user();
        $mailMailer = (string) config('mail.default', 'log');
        $mailConfigured = ! in_array($mailMailer, ['log', 'array', ''], true);

        return response()->json([
            'data' => [
                'account' => [
                    'id' => $user->id,
                    'first_name' => $user->first_name,
                    'last_name' => $user->last_name,
                    'name' => $user->name,
                    'email' => $user->email,
                    'password_changed_at' => $user->password_changed_at?->toISOString(),
                ],
                'preferences' => [
                    'locale' => $user->locale ?? 'fr',
                    'default_currency' => $user->default_currency ?? 'DZD',
                    'email_notifications_enabled' => (bool) ($user->email_notifications_enabled ?? true),
                    'in_app_notifications_enabled' => (bool) ($user->in_app_notifications_enabled ?? true),
                ],
                'mail_configured' => $mailConfigured,
            ],
        ]);
    }

    public function updatePreferences(UpdatePreferencesRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $user = $request->user();

        $user->forceFill([
            'locale' => $validated['locale'],
            'default_currency' => $validated['default_currency'],
            'email_notifications_enabled' => (bool) $validated['email_notifications_enabled'],
            'in_app_notifications_enabled' => (bool) $validated['in_app_notifications_enabled'],
        ])->save();

        return response()->json([
            'message' => 'Préférences enregistrées avec succès.',
            'data' => [
                'locale' => $user->locale,
                'default_currency' => $user->default_currency,
                'email_notifications_enabled' => (bool) $user->email_notifications_enabled,
                'in_app_notifications_enabled' => (bool) $user->in_app_notifications_enabled,
            ],
        ]);
    }

    public function destroyAccount(DeleteAccountRequest $request): JsonResponse
    {
        $user = $request->user();

        $blockingError = DB::transaction(function () use ($user): ?string {
            $memberships = GroupMember::with('group')
                ->where('user_id', $user->id)
                ->lockForUpdate()
                ->get();

            $soleMemberGroupsToDelete = [];

            foreach ($memberships as $membership) {
                $group = $membership->group;
                if (! $group) {
                    continue;
                }

                if (bccomp($this->balanceService->getMemberNetBalanceDzd($group, $user), '0.00', 2) !== 0) {
                    return "Impossible de supprimer votre compte : vous avez encore un solde non réglé dans le groupe « {$group->name} ».";
                }

                if ($this->balanceService->hasMemberPendingSettlements($group, $user)) {
                    return "Impossible de supprimer votre compte : vous avez des remboursements en attente dans le groupe « {$group->name} ».";
                }

                $otherMembersCount = $group->memberships()
                    ->where('user_id', '!=', $user->id)
                    ->count();

                if ($membership->role === GroupMember::ROLE_ADMIN && $otherMembersCount > 0) {
                    $otherAdminsCount = $group->memberships()
                        ->where('role', GroupMember::ROLE_ADMIN)
                        ->where('user_id', '!=', $user->id)
                        ->count();

                    if ($otherAdminsCount === 0) {
                        return "Impossible de supprimer votre compte : vous devez d'abord transférer votre rôle d'administrateur dans le groupe « {$group->name} ».";
                    }
                }

                if ($otherMembersCount > 0) {
                    $hasSharedFinancialHistory =
                        $group->expenses()->whereHas('payers', fn ($q) => $q->where('user_id', $user->id))->exists() ||
                        $group->expenses()->whereHas('shares', fn ($q) => $q->where('user_id', $user->id))->exists() ||
                        $group->settlements()->where(function ($q) use ($user): void {
                            $q->where('from_user_id', $user->id)->orWhere('to_user_id', $user->id);
                        })->exists();

                    if ($hasSharedFinancialHistory) {
                        return "Impossible de supprimer votre compte : votre historique financier dans le groupe « {$group->name} » doit être conservé pour les autres membres.";
                    }

                    $this->activityLogService->log($group, $user, 'member.left', $user, [
                        'user_name' => $user->name,
                        'reason' => 'account_deleted',
                    ]);
                } else {
                    $soleMemberGroupsToDelete[] = $group;
                }
            }

            $soleMemberGroupIds = array_map(fn ($g) => $g->id, $soleMemberGroupsToDelete);

            $hasRemainingFinancialHistory =
                DB::table('expense_payers')
                    ->join('expenses', 'expenses.id', '=', 'expense_payers.expense_id')
                    ->where('expense_payers.user_id', $user->id)
                    ->when(
                        $soleMemberGroupIds !== [],
                        fn ($q) => $q->whereNotIn('expenses.group_id', $soleMemberGroupIds)
                    )
                    ->exists() ||
                DB::table('expense_shares')
                    ->join('expenses', 'expenses.id', '=', 'expense_shares.expense_id')
                    ->where('expense_shares.user_id', $user->id)
                    ->when(
                        $soleMemberGroupIds !== [],
                        fn ($q) => $q->whereNotIn('expenses.group_id', $soleMemberGroupIds)
                    )
                    ->exists() ||
                DB::table('settlements')
                    ->where(function ($q) use ($user): void {
                        $q->where('from_user_id', $user->id)
                            ->orWhere('to_user_id', $user->id);
                    })
                    ->when(
                        $soleMemberGroupIds !== [],
                        fn ($q) => $q->whereNotIn('group_id', $soleMemberGroupIds)
                    )
                    ->exists();

            if ($hasRemainingFinancialHistory) {
                return 'Impossible de supprimer votre compte : vous possédez un historique financier (dépenses ou remboursements) qui doit être conservé pour les autres membres.';
            }

            foreach ($memberships as $membership) {
                $membership->delete();
            }

            foreach ($soleMemberGroupsToDelete as $group) {
                $group->delete();
            }

            $user->notifications()->delete();
            $user->tokens()->delete();
            $user->delete();

            return null;
        });

        if ($blockingError !== null) {
            return response()->json([
                'message' => $blockingError,
            ], 422);
        }

        Auth::forgetGuards();

        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json([
            'message' => 'Votre compte a été supprimé.',
        ]);
    }
}
