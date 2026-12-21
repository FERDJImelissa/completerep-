<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\GroupResource;
use App\Http\Resources\SettlementResource;
use App\Models\ActivityLog;
use App\Models\Expense;
use App\Models\ExpensePayer;
use App\Models\Settlement;
use App\Services\GroupBalanceService;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    private const MONTH_LABELS = [
        1 => 'Jan',
        2 => 'Fév',
        3 => 'Mar',
        4 => 'Avr',
        5 => 'Mai',
        6 => 'Juin',
        7 => 'Juil',
        8 => 'Août',
        9 => 'Sep',
        10 => 'Oct',
        11 => 'Nov',
        12 => 'Déc',
    ];

    private const CATEGORY_COLORS = [
        'Logement' => '#243B53',
        'Courses' => '#2A9D8F',
        'Factures' => '#F59E0B',
        'Loisirs' => '#94A3B8',
        'Transport' => '#0F766E',
        'Maison' => '#6366F1',
        'Autre' => '#CBD5E1',
    ];

    public function __construct(
        private readonly GroupBalanceService $balanceService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $groups = $user->groups()
            ->with(['members', 'activeCodeInvitation'])
            ->withCount('members')
            ->orderByDesc('groups.created_at')
            ->get();

        $groupIds = $groups->pluck('id')->all();

        $totalToPay = '0.00';
        $totalToReceive = '0.00';
        $groupsToPayCount = 0;
        $groupsToReceiveCount = 0;

        foreach ($groups as $group) {
            $net = $this->balanceService->getMemberNetBalanceDzd($group, $user);
            $group->setAttribute('computed_user_balance_dzd', $net);

            $cmp = bccomp($net, '0.00', 2);
            if ($cmp > 0) {
                $totalToReceive = bcadd($totalToReceive, $net, 2);
                $groupsToReceiveCount++;
            } elseif ($cmp < 0) {
                $totalToPay = bcadd($totalToPay, ltrim($net, '-'), 2);
                $groupsToPayCount++;
            }
        }

        $netBalance = bcsub($totalToReceive, $totalToPay, 2);

        $totalPaidByUser = '0.00';
        if ($groupIds !== []) {
            $paidValues = ExpensePayer::query()
                ->join('expenses', 'expenses.id', '=', 'expense_payers.expense_id')
                ->whereIn('expenses.group_id', $groupIds)
                ->where('expense_payers.user_id', $user->id)
                ->pluck('expense_payers.amount_paid_dzd');

            foreach ($paidValues as $val) {
                $totalPaidByUser = bcadd($totalPaidByUser, (string) $val, 2);
            }
        }

        // Current month & 6-month history
        $now = CarbonImmutable::now();
        $monthStart = $now->startOfMonth()->format('Y-m-d');
        $monthEnd = $now->endOfMonth()->format('Y-m-d');

        $currentMonthTotal = '0.00';
        $monthlyExpenses = [];
        $categoriesBreakdown = [];

        $sixMonthsStart = $now->subMonths(5)->startOfMonth()->format('Y-m-d');

        $recentSixMonthExpenses = $groupIds === []
            ? collect()
            : Expense::query()
                ->whereIn('group_id', $groupIds)
                ->whereBetween('expense_date', [$sixMonthsStart, $monthEnd])
                ->get(['amount_dzd', 'category', 'expense_date']);

        $monthBuckets = [];
        for ($i = 5; $i >= 0; $i--) {
            $m = $now->subMonths($i);
            $key = $m->format('Y-m');
            $monthBuckets[$key] = [
                'key' => $key,
                'month' => self::MONTH_LABELS[(int) $m->month] ?? $m->format('M'),
                'total_dzd' => '0.00',
                'active' => $i === 0,
            ];
        }

        $categorySums = [];
        $currentMonthKey = $now->format('Y-m');

        foreach ($recentSixMonthExpenses as $exp) {
            $expKey = $exp->expense_date->format('Y-m');
            $amt = (string) $exp->amount_dzd;

            if (isset($monthBuckets[$expKey])) {
                $monthBuckets[$expKey]['total_dzd'] = bcadd($monthBuckets[$expKey]['total_dzd'], $amt, 2);
            }

            if ($expKey === $currentMonthKey) {
                $currentMonthTotal = bcadd($currentMonthTotal, $amt, 2);
                $cat = $exp->category ?: 'Autre';
                $categorySums[$cat] = bcadd($categorySums[$cat] ?? '0.00', $amt, 2);
            }
        }

        $maxMonthDzd = '0.00';
        foreach ($monthBuckets as $bucket) {
            if (bccomp($bucket['total_dzd'], $maxMonthDzd, 2) > 0) {
                $maxMonthDzd = $bucket['total_dzd'];
            }
        }

        foreach ($monthBuckets as $bucket) {
            $height = 0;
            if (bccomp($maxMonthDzd, '0.00', 2) > 0 && bccomp($bucket['total_dzd'], '0.00', 2) > 0) {
                $ratio = bcdiv(bcmul($bucket['total_dzd'], '100', 4), $maxMonthDzd, 0);
                $height = max(8, min(100, (int) $ratio));
            }
            $monthlyExpenses[] = [
                'month' => $bucket['month'],
                'total_dzd' => $bucket['total_dzd'],
                'height' => $height,
                'active' => $bucket['active'],
            ];
        }

        if (bccomp($currentMonthTotal, '0.00', 2) > 0) {
            uasort($categorySums, fn (string $a, string $b) => bccomp($b, $a, 2));
            foreach ($categorySums as $catLabel => $catSum) {
                $pct = bcdiv(bcmul($catSum, '100', 2), $currentMonthTotal, 1);
                $categoriesBreakdown[] = [
                    'label' => $catLabel,
                    'amount_dzd' => $catSum,
                    'percent' => $pct,
                    'color' => self::CATEGORY_COLORS[$catLabel] ?? '#94A3B8',
                ];
            }
        }

        // Pending settlements requiring user confirmation (to_user_id === user.id)
        $pendingSettlements = $groupIds === []
            ? collect()
            : Settlement::query()
                ->with(['group:id,name', 'fromUser:id,first_name,last_name,name', 'toUser:id,first_name,last_name,name'])
                ->whereIn('group_id', $groupIds)
                ->where('to_user_id', $user->id)
                ->where('status', Settlement::STATUS_PENDING)
                ->orderByDesc('created_at')
                ->limit(5)
                ->get();

        // Recent real activity across user's groups
        $recentActivities = $groupIds === []
            ? collect()
            : ActivityLog::query()
                ->with(['group:id,name', 'actor:id,first_name,last_name,name'])
                ->whereIn('group_id', $groupIds)
                ->orderByDesc('created_at')
                ->orderByDesc('id')
                ->limit(8)
                ->get();

        return response()->json([
            'data' => [
                'summary' => [
                    'total_to_pay_dzd' => $totalToPay,
                    'total_to_receive_dzd' => $totalToReceive,
                    'net_balance_dzd' => $netBalance,
                    'total_paid_dzd' => $totalPaidByUser,
                    'month_expenses_dzd' => $currentMonthTotal,
                    'groups_to_pay_count' => $groupsToPayCount,
                    'groups_to_receive_count' => $groupsToReceiveCount,
                ],
                'monthly_expenses' => $monthlyExpenses,
                'categories' => $categoriesBreakdown,
                'pending_settlements' => $pendingSettlements->map(fn (Settlement $s): array => [
                    ...((new SettlementResource($s))->resolve($request)),
                    'group_name' => $s->group?->name,
                ]),
                'recent_activity' => $recentActivities->map(fn (ActivityLog $log): array => [
                    'id' => $log->id,
                    'group_id' => $log->group_id,
                    'group_name' => $log->group?->name,
                    'actor_name' => $log->actor?->name,
                    'action' => $log->action,
                    'metadata' => $log->metadata ?? [],
                    'created_at' => $log->created_at?->toISOString(),
                ]),
                'groups' => GroupResource::collection($groups->take(3))->resolve($request),
            ],
        ]);
    }
}
