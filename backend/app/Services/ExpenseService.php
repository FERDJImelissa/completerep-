<?php

namespace App\Services;

use App\Models\Expense;
use App\Models\ExpensePayer;
use App\Models\ExpenseShare;
use App\Models\Group;
use App\Models\User;
use App\Notifications\ColocNotification;
use App\Support\MoneyMath;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;

class ExpenseService
{
    public function __construct(
        private readonly ActivityLogService $activityLogService
    ) {}

    /**
     * Create a new expense with multiple payers, equal/custom shares, currency conversion, and optional receipt.
     *
     * @param  array<string, mixed>  $data
     */
    public function create(Group $group, User $actor, array $data, ?UploadedFile $receipt = null): Expense
    {
        $storedReceiptPath = $receipt ? $this->storeReceipt($group, $receipt) : null;

        try {
            return DB::transaction(function () use ($group, $actor, $data, $storedReceiptPath): Expense {
                $lockedGroup = Group::query()->whereKey($group->id)->lockForUpdate()->firstOrFail();

                $prepared = $this->prepareExpensePayload($lockedGroup, $data);

                $expense = Expense::create([
                    'group_id' => $lockedGroup->id,
                    'created_by' => $actor->id,
                    'title' => trim((string) $data['title']),
                    'description' => isset($data['description'])
                        ? (trim((string) $data['description']) ?: null)
                        : null,
                    'category' => $data['category'] ?? 'Autre',
                    'amount' => $prepared['amount'],
                    'currency' => $prepared['currency'],
                    'exchange_rate' => $prepared['exchange_rate'],
                    'amount_dzd' => $prepared['amount_dzd'],
                    'split_type' => $prepared['split_type'],
                    'expense_date' => $data['expense_date'],
                    'receipt_path' => $storedReceiptPath,
                ]);

                $this->syncPayersAndShares($expense, $prepared['payers'], $prepared['shares']);

                $this->activityLogService->log($lockedGroup, $actor, 'expense.created', $expense, [
                    'title' => $expense->title,
                    'amount' => $expense->amount,
                    'currency' => $expense->currency,
                    'amount_dzd' => $expense->amount_dzd,
                    'exchange_rate' => $expense->exchange_rate,
                ]);

                $recipients = $lockedGroup->members()
                    ->where('users.id', '!=', $actor->id)
                    ->where('users.in_app_notifications_enabled', true)
                    ->get();
                if ($recipients->isNotEmpty()) {
                    Notification::send(
                        $recipients,
                        new ColocNotification(
                            title: 'Nouvelle dépense ajoutée',
                            message: "{$actor->name} a ajouté « {$expense->title} » ({$expense->amount} {$expense->currency}) dans « {$lockedGroup->name} ».",
                            type: 'expense.created',
                            groupId: $lockedGroup->id,
                            resourceType: 'expense',
                            resourceId: $expense->id,
                        )
                    );
                }

                return $expense->load(['payers.user', 'shares.user', 'creator']);
            });
        } catch (\Throwable $e) {
            if ($storedReceiptPath !== null) {
                Storage::disk('local')->delete($storedReceiptPath);
            }
            throw $e;
        }
    }

    /**
     * Update an existing expense and optionally replace or remove its receipt.
     *
     * @param  array<string, mixed>  $data
     */
    public function update(
        Expense $expense,
        User $actor,
        array $data,
        ?UploadedFile $receipt = null,
        bool $removeReceipt = false
    ): Expense {
        $oldReceiptPath = $expense->receipt_path;
        $newReceiptPath = $receipt ? $this->storeReceipt($expense->group, $receipt) : null;

        try {
            $updated = DB::transaction(function () use (
                $expense,
                $actor,
                $data,
                $newReceiptPath,
                $removeReceipt,
                $oldReceiptPath
            ): Expense {
                $lockedExpense = Expense::query()->whereKey($expense->id)->lockForUpdate()->firstOrFail();
                $lockedGroup = Group::query()->whereKey($lockedExpense->group_id)->lockForUpdate()->firstOrFail();

                $prepared = $this->prepareExpensePayload($lockedGroup, $data);

                $receiptPath = $oldReceiptPath;
                if ($newReceiptPath !== null) {
                    $receiptPath = $newReceiptPath;
                } elseif ($removeReceipt) {
                    $receiptPath = null;
                }

                $previousAmountDzd = (string) $lockedExpense->amount_dzd;

                $lockedExpense->update([
                    'title' => trim((string) $data['title']),
                    'description' => isset($data['description'])
                        ? (trim((string) $data['description']) ?: null)
                        : null,
                    'category' => $data['category'] ?? $lockedExpense->category,
                    'amount' => $prepared['amount'],
                    'currency' => $prepared['currency'],
                    'exchange_rate' => $prepared['exchange_rate'],
                    'amount_dzd' => $prepared['amount_dzd'],
                    'split_type' => $prepared['split_type'],
                    'expense_date' => $data['expense_date'],
                    'receipt_path' => $receiptPath,
                ]);

                $lockedExpense->payers()->delete();
                $lockedExpense->shares()->delete();
                $this->syncPayersAndShares($lockedExpense, $prepared['payers'], $prepared['shares']);

                $this->activityLogService->log($lockedGroup, $actor, 'expense.updated', $lockedExpense, [
                    'title' => $lockedExpense->title,
                    'previous_amount_dzd' => $previousAmountDzd,
                    'new_amount_dzd' => $lockedExpense->amount_dzd,
                    'currency' => $lockedExpense->currency,
                ]);

                $recipients = $lockedGroup->members()
                    ->where('users.id', '!=', $actor->id)
                    ->where('users.in_app_notifications_enabled', true)
                    ->get();
                if ($recipients->isNotEmpty()) {
                    Notification::send(
                        $recipients,
                        new ColocNotification(
                            title: 'Dépense modifiée',
                            message: "{$actor->name} a modifié « {$lockedExpense->title} » ({$lockedExpense->amount} {$lockedExpense->currency}) dans « {$lockedGroup->name} ».",
                            type: 'expense.updated',
                            groupId: $lockedGroup->id,
                            resourceType: 'expense',
                            resourceId: $lockedExpense->id,
                        )
                    );
                }

                return $lockedExpense->load(['payers.user', 'shares.user', 'creator']);
            });

            if ($oldReceiptPath !== null && ($newReceiptPath !== null || $removeReceipt)) {
                Storage::disk('local')->delete($oldReceiptPath);
            }

            return $updated;
        } catch (\Throwable $e) {
            if ($newReceiptPath !== null) {
                Storage::disk('local')->delete($newReceiptPath);
            }
            throw $e;
        }
    }

    /**
     * Delete an expense, log the action, and remove its stored receipt file.
     */
    public function delete(Expense $expense, User $actor): void
    {
        $receiptPath = $expense->receipt_path;

        DB::transaction(function () use ($expense, $actor): void {
            $lockedExpense = Expense::query()->whereKey($expense->id)->lockForUpdate()->firstOrFail();
            $lockedGroup = Group::query()->whereKey($lockedExpense->group_id)->lockForUpdate()->firstOrFail();

            $this->activityLogService->log($lockedGroup, $actor, 'expense.deleted', $lockedExpense, [
                'title' => $lockedExpense->title,
                'amount' => $lockedExpense->amount,
                'currency' => $lockedExpense->currency,
                'amount_dzd' => $lockedExpense->amount_dzd,
            ]);

            $lockedExpense->delete();
        });

        if ($receiptPath !== null) {
            Storage::disk('local')->delete($receiptPath);
        }
    }

    /**
     * Validate and compute all BCMath amounts for payers and shares.
     *
     * @param  array<string, mixed>  $data
     * @return array{
     *     amount: string,
     *     currency: string,
     *     exchange_rate: string,
     *     amount_dzd: string,
     *     split_type: string,
     *     payers: array<int, array{user_id: int, amount_paid: string, amount_paid_dzd: string}>,
     *     shares: array<int, array{user_id: int, share_amount: string, share_amount_dzd: string}>
     * }
     */
    private function prepareExpensePayload(Group $group, array $data): array
    {
        try {
            $amount = MoneyMath::normalize($data['amount'], 2);
        } catch (InvalidArgumentException) {
            throw ValidationException::withMessages([
                'amount' => ['Le montant de la dépense est invalide.'],
            ]);
        }

        if (bccomp($amount, '0.00', 2) <= 0) {
            throw ValidationException::withMessages([
                'amount' => ['Le montant de la dépense doit être supérieur à zéro.'],
            ]);
        }

        $currency = (string) ($data['currency'] ?? 'DZD');
        if (! in_array($currency, Expense::CURRENCIES, true)) {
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

        $memberIds = $group->memberships()->pluck('user_id')->map(fn ($id) => (int) $id)->all();

        // Validate payers
        $rawPayers = $data['payers'] ?? [];
        if (! is_array($rawPayers) || $rawPayers === []) {
            throw ValidationException::withMessages([
                'payers' => ['Au moins un payeur est requis.'],
            ]);
        }

        $seenPayers = [];
        $payerAmounts = [];
        $payerSum = '0.00';

        foreach ($rawPayers as $payerEntry) {
            $uid = (int) ($payerEntry['user_id'] ?? 0);
            if (! in_array($uid, $memberIds, true)) {
                throw ValidationException::withMessages([
                    'payers' => ['Tous les payeurs doivent être membres du groupe.'],
                ]);
            }
            if (isset($seenPayers[$uid])) {
                throw ValidationException::withMessages([
                    'payers' => ['Un payeur ne peut pas apparaître plusieurs fois.'],
                ]);
            }

            try {
                $paid = MoneyMath::normalize($payerEntry['amount_paid'] ?? '0', 2);
            } catch (InvalidArgumentException) {
                throw ValidationException::withMessages([
                    'payers' => ['Un montant payé est invalide.'],
                ]);
            }

            if (bccomp($paid, '0.00', 2) <= 0) {
                throw ValidationException::withMessages([
                    'payers' => ['Chaque payeur doit avoir un montant supérieur à zéro.'],
                ]);
            }

            $seenPayers[$uid] = true;
            $payerAmounts[] = ['user_id' => $uid, 'amount_paid' => $paid];
            $payerSum = bcadd($payerSum, $paid, 2);
        }

        if (bccomp($payerSum, $amount, 2) !== 0) {
            throw ValidationException::withMessages([
                'payers' => ['La somme des montants payés doit correspondre exactement au montant total de la dépense.'],
            ]);
        }

        $payerDzdList = MoneyMath::allocateDzdAmounts(
            array_column($payerAmounts, 'amount_paid'),
            $currency,
            $conversion['rate'],
            $conversion['amount_dzd']
        );

        $payers = [];
        foreach ($payerAmounts as $idx => $payer) {
            $payers[] = [
                'user_id' => $payer['user_id'],
                'amount_paid' => $payer['amount_paid'],
                'amount_paid_dzd' => $payerDzdList[$idx],
            ];
        }

        // Validate shares / participants
        $splitType = (string) ($data['split_type'] ?? Expense::SPLIT_EQUAL);
        if (! in_array($splitType, Expense::SPLIT_TYPES, true)) {
            throw ValidationException::withMessages([
                'split_type' => ['Le mode de répartition est invalide.'],
            ]);
        }

        $shares = $this->computeShares(
            $splitType,
            $amount,
            $currency,
            $conversion['rate'],
            $conversion['amount_dzd'],
            $memberIds,
            $data
        );

        return [
            'amount' => $amount,
            'currency' => $currency,
            'exchange_rate' => $conversion['rate'],
            'amount_dzd' => $conversion['amount_dzd'],
            'split_type' => $splitType,
            'payers' => $payers,
            'shares' => $shares,
        ];
    }

    /**
     * @param  array<int, int>  $memberIds
     * @param  array<string, mixed>  $data
     * @return array<int, array{user_id: int, share_amount: string, share_amount_dzd: string}>
     */
    private function computeShares(
        string $splitType,
        string $amount,
        string $currency,
        string $rate,
        string $amountDzd,
        array $memberIds,
        array $data
    ): array {
        if ($splitType === Expense::SPLIT_EQUAL) {
            $participantIds = array_values(array_unique(array_map('intval', $data['participant_ids'] ?? [])));

            if ($participantIds === []) {
                throw ValidationException::withMessages([
                    'participant_ids' => ['Au moins un participant est requis.'],
                ]);
            }

            foreach ($participantIds as $uid) {
                if (! in_array($uid, $memberIds, true)) {
                    throw ValidationException::withMessages([
                        'participant_ids' => ['Tous les participants doivent être membres du groupe.'],
                    ]);
                }
            }

            $splitOriginal = MoneyMath::splitEqually($amount, count($participantIds));
            $splitDzd = MoneyMath::allocateDzdAmounts($splitOriginal, $currency, $rate, $amountDzd);

            $shares = [];
            foreach ($participantIds as $idx => $uid) {
                $shares[] = [
                    'user_id' => $uid,
                    'share_amount' => $splitOriginal[$idx],
                    'share_amount_dzd' => $splitDzd[$idx],
                ];
            }

            return $shares;
        }

        $rawShares = $data['shares'] ?? [];
        if (! is_array($rawShares) || $rawShares === []) {
            throw ValidationException::withMessages([
                'shares' => ['Les parts personnalisées sont requises.'],
            ]);
        }

        $seenParticipants = [];
        $shareEntries = [];
        $shareSum = '0.00';

        foreach ($rawShares as $shareEntry) {
            $uid = (int) ($shareEntry['user_id'] ?? 0);
            if (! in_array($uid, $memberIds, true)) {
                throw ValidationException::withMessages([
                    'shares' => ['Tous les participants doivent être membres du groupe.'],
                ]);
            }
            if (isset($seenParticipants[$uid])) {
                throw ValidationException::withMessages([
                    'shares' => ['Un participant ne peut pas apparaître plusieurs fois.'],
                ]);
            }

            try {
                $shareAmt = MoneyMath::normalize($shareEntry['share_amount'] ?? '0', 2);
            } catch (InvalidArgumentException) {
                throw ValidationException::withMessages([
                    'shares' => ['Un montant de part est invalide.'],
                ]);
            }

            if (bccomp($shareAmt, '0.00', 2) <= 0) {
                throw ValidationException::withMessages([
                    'shares' => ['Chaque participant doit avoir une part supérieure à zéro.'],
                ]);
            }

            $seenParticipants[$uid] = true;
            $shareEntries[] = ['user_id' => $uid, 'share_amount' => $shareAmt];
            $shareSum = bcadd($shareSum, $shareAmt, 2);
        }

        if (bccomp($shareSum, $amount, 2) !== 0) {
            throw ValidationException::withMessages([
                'shares' => ['La somme des parts doit correspondre exactement au montant total de la dépense.'],
            ]);
        }

        $shareDzdList = MoneyMath::allocateDzdAmounts(
            array_column($shareEntries, 'share_amount'),
            $currency,
            $rate,
            $amountDzd
        );

        $shares = [];
        foreach ($shareEntries as $idx => $entry) {
            $shares[] = [
                'user_id' => $entry['user_id'],
                'share_amount' => $entry['share_amount'],
                'share_amount_dzd' => $shareDzdList[$idx],
            ];
        }

        return $shares;
    }

    /**
     * @param  array<int, array{user_id: int, amount_paid: string, amount_paid_dzd: string}>  $payers
     * @param  array<int, array{user_id: int, share_amount: string, share_amount_dzd: string}>  $shares
     */
    private function syncPayersAndShares(Expense $expense, array $payers, array $shares): void
    {
        foreach ($payers as $payer) {
            ExpensePayer::create([
                'expense_id' => $expense->id,
                'user_id' => $payer['user_id'],
                'amount_paid' => $payer['amount_paid'],
                'amount_paid_dzd' => $payer['amount_paid_dzd'],
            ]);
        }

        foreach ($shares as $share) {
            ExpenseShare::create([
                'expense_id' => $expense->id,
                'user_id' => $share['user_id'],
                'share_amount' => $share['share_amount'],
                'share_amount_dzd' => $share['share_amount_dzd'],
            ]);
        }
    }

    private function storeReceipt(Group $group, UploadedFile $receipt): string
    {
        $path = $receipt->store("receipts/group_{$group->id}", 'local');

        if ($path === false) {
            throw new \RuntimeException('Impossible d\'enregistrer le justificatif.');
        }

        return $path;
    }
}
