<?php

namespace App\Services;

use App\Models\ExpensePayer;
use App\Models\ExpenseShare;
use App\Models\Group;
use App\Models\Settlement;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class GroupBalanceService
{
    /**
     * Compute full member balances and simplified debts in DZD for a group using BCMath.
     *
     * @return array{
     *     total_expenses_dzd: string,
     *     members: array<int, array{
     *         user_id: int,
     *         name: string,
     *         total_paid_dzd: string,
     *         total_share_dzd: string,
     *         settlements_sent_dzd: string,
     *         settlements_received_dzd: string,
     *         net_balance_dzd: string
     *     }>,
     *     simplified_debts: array<int, array{
     *         from_user_id: int,
     *         from_user_name: string,
     *         to_user_id: int,
     *         to_user_name: string,
     *         amount_dzd: string
     *     }>
     * }
     */
    public function getGroupBalancesSummary(Group $group): array
    {
        $members = $group->members()
            ->orderBy('users.id')
            ->get(['users.id', 'users.first_name', 'users.last_name', 'users.name']);

        $paidByUser = ExpensePayer::query()
            ->join('expenses', 'expenses.id', '=', 'expense_payers.expense_id')
            ->where('expenses.group_id', $group->id)
            ->groupBy('expense_payers.user_id')
            ->select('expense_payers.user_id', DB::raw('SUM(expense_payers.amount_paid_dzd) as total'))
            ->pluck('total', 'user_id');

        $sharesByUser = ExpenseShare::query()
            ->join('expenses', 'expenses.id', '=', 'expense_shares.expense_id')
            ->where('expenses.group_id', $group->id)
            ->groupBy('expense_shares.user_id')
            ->select('expense_shares.user_id', DB::raw('SUM(expense_shares.share_amount_dzd) as total'))
            ->pluck('total', 'user_id');

        $sentCompletedByUser = Settlement::query()
            ->where('group_id', $group->id)
            ->where('status', Settlement::STATUS_COMPLETED)
            ->groupBy('from_user_id')
            ->select('from_user_id', DB::raw('SUM(amount_dzd) as total'))
            ->pluck('total', 'from_user_id');

        $receivedCompletedByUser = Settlement::query()
            ->where('group_id', $group->id)
            ->where('status', Settlement::STATUS_COMPLETED)
            ->groupBy('to_user_id')
            ->select('to_user_id', DB::raw('SUM(amount_dzd) as total'))
            ->pluck('total', 'to_user_id');

        $totalExpensesDzd = (string) ($group->expenses()->sum('amount_dzd') ?? '0.00');
        $totalExpensesDzd = bcadd($totalExpensesDzd, '0.00', 2);

        $memberBalances = [];
        $creditors = [];
        $debtors = [];

        foreach ($members as $member) {
            $uid = $member->id;
            $paid = bcadd((string) ($paidByUser[$uid] ?? '0.00'), '0.00', 2);
            $share = bcadd((string) ($sharesByUser[$uid] ?? '0.00'), '0.00', 2);
            $sent = bcadd((string) ($sentCompletedByUser[$uid] ?? '0.00'), '0.00', 2);
            $received = bcadd((string) ($receivedCompletedByUser[$uid] ?? '0.00'), '0.00', 2);

            // Net balance = (paid - share) + (settlements sent - settlements received)
            $expenseDelta = bcsub($paid, $share, 2);
            $settlementDelta = bcsub($sent, $received, 2);
            $net = bcadd($expenseDelta, $settlementDelta, 2);

            $memberBalances[] = [
                'user_id' => $uid,
                'name' => $member->name,
                'total_paid_dzd' => $paid,
                'total_share_dzd' => $share,
                'settlements_sent_dzd' => $sent,
                'settlements_received_dzd' => $received,
                'net_balance_dzd' => $net,
            ];

            if (bccomp($net, '0.00', 2) > 0) {
                $creditors[] = [
                    'user_id' => $uid,
                    'name' => $member->name,
                    'amount' => $net,
                ];
            } elseif (bccomp($net, '0.00', 2) < 0) {
                $debtors[] = [
                    'user_id' => $uid,
                    'name' => $member->name,
                    'amount' => ltrim($net, '-'),
                ];
            }
        }

        $simplifiedDebts = $this->simplifyDebts($creditors, $debtors);

        return [
            'total_expenses_dzd' => $totalExpensesDzd,
            'members' => $memberBalances,
            'simplified_debts' => $simplifiedDebts,
        ];
    }

    /**
     * Get the net balance of a member in DZD as a fixed-point decimal string.
     */
    public function getMemberNetBalanceDzd(Group $group, User $user): string
    {
        $summary = $this->getGroupBalancesSummary($group);

        foreach ($summary['members'] as $entry) {
            if ($entry['user_id'] === $user->id) {
                return $entry['net_balance_dzd'];
            }
        }

        return '0.00';
    }

    /**
     * Determine whether any member in the group has a non-zero net balance.
     */
    public function hasUnsettledBalances(Group $group): bool
    {
        $summary = $this->getGroupBalancesSummary($group);

        foreach ($summary['members'] as $entry) {
            if (bccomp($entry['net_balance_dzd'], '0.00', 2) !== 0) {
                return true;
            }
        }

        return false;
    }

    /**
     * Determine whether the group has any pending settlements.
     */
    public function hasPendingSettlements(Group $group): bool
    {
        return $group->settlements()
            ->where('status', Settlement::STATUS_PENDING)
            ->exists();
    }

    /**
     * Determine whether a specific member is involved in any pending settlement.
     */
    public function hasMemberPendingSettlements(Group $group, User $user): bool
    {
        return $group->settlements()
            ->where('status', Settlement::STATUS_PENDING)
            ->where(function ($query) use ($user): void {
                $query->where('from_user_id', $user->id)
                    ->orWhere('to_user_id', $user->id);
            })
            ->exists();
    }

    /**
     * Compute the maximum remaining amount in DZD that $fromUser can declare to $toUser,
     * taking existing pending settlements into account to prevent over-settlement.
     */
    public function getMaxDeclarableSettlementDzd(Group $group, User $fromUser, User $toUser): string
    {
        $summary = $this->getGroupBalancesSummary($group);

        $fromBalance = '0.00';
        $toBalance = '0.00';

        foreach ($summary['members'] as $entry) {
            if ($entry['user_id'] === $fromUser->id) {
                $fromBalance = $entry['net_balance_dzd'];
            }
            if ($entry['user_id'] === $toUser->id) {
                $toBalance = $entry['net_balance_dzd'];
            }
        }

        // Debtor must owe money (< 0) and creditor must be owed money (> 0)
        if (bccomp($fromBalance, '0.00', 2) >= 0 || bccomp($toBalance, '0.00', 2) <= 0) {
            return '0.00';
        }

        $totalOwedByFrom = ltrim($fromBalance, '-');

        $pendingOutgoingFrom = bcadd((string) ($group->settlements()
            ->where('status', Settlement::STATUS_PENDING)
            ->where('from_user_id', $fromUser->id)
            ->sum('amount_dzd') ?? '0.00'), '0.00', 2);

        $pendingIncomingTo = bcadd((string) ($group->settlements()
            ->where('status', Settlement::STATUS_PENDING)
            ->where('to_user_id', $toUser->id)
            ->sum('amount_dzd') ?? '0.00'), '0.00', 2);

        $remainingFromDebt = bcsub($totalOwedByFrom, $pendingOutgoingFrom, 2);
        $remainingToCredit = bcsub($toBalance, $pendingIncomingTo, 2);

        if (bccomp($remainingFromDebt, '0.00', 2) <= 0 || bccomp($remainingToCredit, '0.00', 2) <= 0) {
            return '0.00';
        }

        return bccomp($remainingFromDebt, $remainingToCredit, 2) <= 0
            ? $remainingFromDebt
            : $remainingToCredit;
    }

    /**
     * Greedy debt simplification algorithm in BCMath producing at most N-1 transfers.
     *
     * @param  array<int, array{user_id: int, name: string, amount: string}>  $creditors
     * @param  array<int, array{user_id: int, name: string, amount: string}>  $debtors
     * @return array<int, array{from_user_id: int, from_user_name: string, to_user_id: int, to_user_name: string, amount_dzd: string}>
     */
    private function simplifyDebts(array $creditors, array $debtors): array
    {
        usort($creditors, fn (array $a, array $b) => bccomp($b['amount'], $a['amount'], 2) ?: ($a['user_id'] <=> $b['user_id']));
        usort($debtors, fn (array $a, array $b) => bccomp($b['amount'], $a['amount'], 2) ?: ($a['user_id'] <=> $b['user_id']));

        $transfers = [];
        $i = 0;
        $j = 0;

        while ($i < count($debtors) && $j < count($creditors)) {
            $debt = $debtors[$i]['amount'];
            $credit = $creditors[$j]['amount'];

            $transferAmount = bccomp($debt, $credit, 2) <= 0 ? $debt : $credit;

            if (bccomp($transferAmount, '0.00', 2) > 0) {
                $transfers[] = [
                    'from_user_id' => $debtors[$i]['user_id'],
                    'from_user_name' => $debtors[$i]['name'],
                    'to_user_id' => $creditors[$j]['user_id'],
                    'to_user_name' => $creditors[$j]['name'],
                    'amount_dzd' => $transferAmount,
                ];
            }

            $debtors[$i]['amount'] = bcsub($debt, $transferAmount, 2);
            $creditors[$j]['amount'] = bcsub($credit, $transferAmount, 2);

            if (bccomp($debtors[$i]['amount'], '0.00', 2) === 0) {
                $i++;
            }
            if (bccomp($creditors[$j]['amount'], '0.00', 2) === 0) {
                $j++;
            }
        }

        return $transfers;
    }
}
