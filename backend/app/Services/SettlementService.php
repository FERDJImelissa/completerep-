<?php

namespace App\Services;

use App\Models\Group;
use App\Models\Settlement;
use App\Models\User;
use App\Notifications\ColocNotification;
use App\Support\MoneyMath;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;

class SettlementService
{
    public function __construct(
        private readonly GroupBalanceService $balanceService,
        private readonly ActivityLogService $activityLogService
    ) {}

    /**
     * Declare a partial or total settlement from $fromUser to $toUser in a group.
     *
     * @param  array<string, mixed>  $data
     */
    public function declare(Group $group, User $fromUser, array $data): Settlement
    {
        return DB::transaction(function () use ($group, $fromUser, $data): Settlement {
            $lockedGroup = Group::query()->whereKey($group->id)->lockForUpdate()->firstOrFail();

            $toUserId = (int) ($data['to_user_id'] ?? 0);
            if ($toUserId === $fromUser->id) {
                throw ValidationException::withMessages([
                    'to_user_id' => ['Vous ne pouvez pas vous rembourser vous-même.'],
                ]);
            }

            $toUser = User::find($toUserId);
            if (! $toUser || ! $lockedGroup->hasMember($fromUser) || ! $lockedGroup->hasMember($toUser)) {
                throw ValidationException::withMessages([
                    'to_user_id' => ['Les deux utilisateurs doivent être membres du groupe.'],
                ]);
            }

            try {
                $amount = MoneyMath::normalize($data['amount'] ?? '0', 2);
            } catch (InvalidArgumentException) {
                throw ValidationException::withMessages([
                    'amount' => ['Le montant du remboursement est invalide.'],
                ]);
            }

            if (bccomp($amount, '0.00', 2) <= 0) {
                throw ValidationException::withMessages([
                    'amount' => ['Le montant du remboursement doit être supérieur à zéro.'],
                ]);
            }

            $currency = (string) ($data['currency'] ?? 'DZD');
            if (! in_array($currency, Settlement::CURRENCIES, true)) {
                throw ValidationException::withMessages([
                    'currency' => ['La devise doit être DZD, EUR ou USD.'],
                ]);
            }

            try {
                $conversion = MoneyMath::convertToDzd($amount, $currency, $data['exchange_rate'] ?? null);
            } catch (InvalidArgumentException $e) {
                throw ValidationException::withMessages([
                    'exchange_rate' => [$e->getMessage()],
                ]);
            }

            // Lock existing pending settlements in this group to prevent concurrent double-declaration
            $lockedGroup->settlements()
                ->where('status', Settlement::STATUS_PENDING)
                ->lockForUpdate()
                ->get();

            $maxDeclarableDzd = $this->balanceService->getMaxDeclarableSettlementDzd($lockedGroup, $fromUser, $toUser);

            if (bccomp($maxDeclarableDzd, '0.00', 2) <= 0) {
                throw ValidationException::withMessages([
                    'amount' => ['Aucune dette restante à rembourser envers ce membre.'],
                ]);
            }

            if (bccomp($conversion['amount_dzd'], $maxDeclarableDzd, 2) > 0) {
                throw ValidationException::withMessages([
                    'amount' => ["Le montant dépasse la dette restante ({$maxDeclarableDzd} DZD)."],
                ]);
            }

            $settlement = Settlement::create([
                'group_id' => $lockedGroup->id,
                'from_user_id' => $fromUser->id,
                'to_user_id' => $toUser->id,
                'amount' => $amount,
                'currency' => $currency,
                'exchange_rate' => $conversion['rate'],
                'amount_dzd' => $conversion['amount_dzd'],
                'payment_method' => $data['payment_method'] ?? null,
                'status' => Settlement::STATUS_PENDING,
                'note' => isset($data['note']) ? (trim((string) $data['note']) ?: null) : null,
            ]);

            $this->activityLogService->log($lockedGroup, $fromUser, 'settlement.declared', $settlement, [
                'from_user_id' => $fromUser->id,
                'to_user_id' => $toUser->id,
                'to_user_name' => $toUser->name,
                'amount' => $settlement->amount,
                'currency' => $settlement->currency,
                'amount_dzd' => $settlement->amount_dzd,
            ]);

            if ($toUser->in_app_notifications_enabled ?? true) {
                $toUser->notify(new ColocNotification(
                    title: 'Remboursement à confirmer',
                    message: "{$fromUser->name} indique vous avoir remboursé {$settlement->amount} {$settlement->currency} dans « {$lockedGroup->name} ».",
                    type: 'settlement.declared',
                    groupId: $lockedGroup->id,
                    resourceType: 'settlement',
                    resourceId: $settlement->id,
                ));
            }

            return $settlement->load(['fromUser', 'toUser']);
        });
    }

    /**
     * Confirm reception of a pending settlement (only allowed for the recipient).
     */
    public function confirm(Settlement $settlement, User $recipient): Settlement
    {
        return DB::transaction(function () use ($settlement, $recipient): Settlement {
            $lockedSettlement = Settlement::query()->whereKey($settlement->id)->lockForUpdate()->firstOrFail();
            $lockedGroup = Group::query()->whereKey($lockedSettlement->group_id)->lockForUpdate()->firstOrFail();

            if ($lockedSettlement->to_user_id !== $recipient->id) {
                throw new AuthorizationException('Seul le destinataire peut confirmer ce remboursement.');
            }

            if ($lockedSettlement->status !== Settlement::STATUS_PENDING) {
                throw ValidationException::withMessages([
                    'settlement' => ['Ce remboursement a déjà été traité.'],
                ]);
            }

            $lockedSettlement->update([
                'status' => Settlement::STATUS_COMPLETED,
                'responded_at' => now(),
            ]);

            $this->activityLogService->log($lockedGroup, $recipient, 'settlement.completed', $lockedSettlement, [
                'from_user_id' => $lockedSettlement->from_user_id,
                'to_user_id' => $lockedSettlement->to_user_id,
                'amount_dzd' => $lockedSettlement->amount_dzd,
            ]);

            if ($lockedSettlement->fromUser && ($lockedSettlement->fromUser->in_app_notifications_enabled ?? true)) {
                $lockedSettlement->fromUser->notify(new ColocNotification(
                    title: 'Remboursement confirmé',
                    message: "{$recipient->name} a confirmé votre remboursement de {$lockedSettlement->amount} {$lockedSettlement->currency} dans « {$lockedGroup->name} ».",
                    type: 'settlement.completed',
                    groupId: $lockedGroup->id,
                    resourceType: 'settlement',
                    resourceId: $lockedSettlement->id,
                ));
            }

            return $lockedSettlement->load(['fromUser', 'toUser']);
        });
    }

    /**
     * Refuse a pending settlement (only allowed for the recipient).
     */
    public function refuse(Settlement $settlement, User $recipient): Settlement
    {
        return DB::transaction(function () use ($settlement, $recipient): Settlement {
            $lockedSettlement = Settlement::query()->whereKey($settlement->id)->lockForUpdate()->firstOrFail();
            $lockedGroup = Group::query()->whereKey($lockedSettlement->group_id)->lockForUpdate()->firstOrFail();

            if ($lockedSettlement->to_user_id !== $recipient->id) {
                throw new AuthorizationException('Seul le destinataire peut refuser ce remboursement.');
            }

            if ($lockedSettlement->status !== Settlement::STATUS_PENDING) {
                throw ValidationException::withMessages([
                    'settlement' => ['Ce remboursement a déjà été traité.'],
                ]);
            }

            $lockedSettlement->update([
                'status' => Settlement::STATUS_REFUSED,
                'responded_at' => now(),
            ]);

            $this->activityLogService->log($lockedGroup, $recipient, 'settlement.refused', $lockedSettlement, [
                'from_user_id' => $lockedSettlement->from_user_id,
                'to_user_id' => $lockedSettlement->to_user_id,
                'amount_dzd' => $lockedSettlement->amount_dzd,
            ]);

            if ($lockedSettlement->fromUser && ($lockedSettlement->fromUser->in_app_notifications_enabled ?? true)) {
                $lockedSettlement->fromUser->notify(new ColocNotification(
                    title: 'Remboursement refusé',
                    message: "{$recipient->name} a refusé votre remboursement de {$lockedSettlement->amount} {$lockedSettlement->currency} dans « {$lockedGroup->name} ».",
                    type: 'settlement.refused',
                    groupId: $lockedGroup->id,
                    resourceType: 'settlement',
                    resourceId: $lockedSettlement->id,
                ));
            }

            return $lockedSettlement->load(['fromUser', 'toUser']);
        });
    }
}
