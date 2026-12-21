<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Group;
use App\Services\GroupBalanceService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class GroupBalanceController extends Controller
{
    public function __construct(
        private readonly GroupBalanceService $balanceService
    ) {}

    public function show(Request $request, Group $group): JsonResponse
    {
        Gate::authorize('view', $group);

        $summary = $this->balanceService->getGroupBalancesSummary($group);
        $userId = $request->user()->id;

        $userNetBalance = '0.00';
        foreach ($summary['members'] as $entry) {
            if ($entry['user_id'] === $userId) {
                $userNetBalance = $entry['net_balance_dzd'];
                break;
            }
        }

        $totalOutstandingDebt = '0.00';
        foreach ($summary['simplified_debts'] as $transfer) {
            $totalOutstandingDebt = bcadd($totalOutstandingDebt, $transfer['amount_dzd'], 2);
        }

        $userToReceive = bccomp($userNetBalance, '0.00', 2) > 0 ? $userNetBalance : '0.00';
        $userToPay = bccomp($userNetBalance, '0.00', 2) < 0 ? ltrim($userNetBalance, '-') : '0.00';

        return response()->json([
            'data' => [
                'group_id' => $group->id,
                'currency' => 'DZD',
                'total_expenses_dzd' => $summary['total_expenses_dzd'],
                'total_outstanding_debt_dzd' => $totalOutstandingDebt,
                'user_net_balance_dzd' => $userNetBalance,
                'user_to_receive_dzd' => $userToReceive,
                'user_to_pay_dzd' => $userToPay,
                'members' => $summary['members'],
                'simplified_debts' => $summary['simplified_debts'],
            ],
        ]);
    }
}
