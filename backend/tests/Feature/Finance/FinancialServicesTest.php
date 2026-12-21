<?php

namespace Tests\Feature\Finance;

use App\Models\Group;
use App\Models\GroupMember;
use App\Models\Settlement;
use App\Models\User;
use App\Services\ExpenseService;
use App\Services\GroupBalanceService;
use App\Services\SettlementService;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class FinancialServicesTest extends TestCase
{
    use RefreshDatabase;

    private ExpenseService $expenseService;

    private GroupBalanceService $balanceService;

    private SettlementService $settlementService;

    protected function setUp(): void
    {
        parent::setUp();

        $this->expenseService = app(ExpenseService::class);
        $this->balanceService = app(GroupBalanceService::class);
        $this->settlementService = app(SettlementService::class);
    }

    /**
     * @return array{group: Group, members: array<int, User>}
     */
    private function createGroupWithUsers(int $count = 3): array
    {
        $users = [];
        for ($i = 0; $i < $count; $i++) {
            $users[] = User::factory()->create();
        }

        $group = Group::create([
            'name' => 'Colocation Test',
            'category' => 'Colocation',
            'currency' => 'DZD',
            'created_by' => $users[0]->id,
        ]);

        foreach ($users as $index => $user) {
            GroupMember::create([
                'group_id' => $group->id,
                'user_id' => $user->id,
                'role' => $index === 0 ? GroupMember::ROLE_ADMIN : GroupMember::ROLE_MEMBER,
                'joined_at' => now(),
            ]);
        }

        return ['group' => $group, 'members' => $users];
    }

    public function test_equal_split_distributes_remainder_cents_and_balances_sum_to_zero(): void
    {
        ['group' => $group, 'members' => [$alice, $bob, $carol]] = $this->createGroupWithUsers(3);

        $expense = $this->expenseService->create($group, $alice, [
            'title' => 'Courses 100 DZD',
            'category' => 'Courses',
            'amount' => '100.00',
            'currency' => 'DZD',
            'split_type' => 'equal',
            'expense_date' => '2026-12-20',
            'payers' => [
                ['user_id' => $alice->id, 'amount_paid' => '100.00'],
            ],
            'participant_ids' => [$alice->id, $bob->id, $carol->id],
        ]);

        $shares = $expense->shares->pluck('share_amount', 'user_id');

        $this->assertSame('33.34', (string) $shares[$alice->id]);
        $this->assertSame('33.33', (string) $shares[$bob->id]);
        $this->assertSame('33.33', (string) $shares[$carol->id]);

        $summary = $this->balanceService->getGroupBalancesSummary($group);
        $sum = '0.00';
        foreach ($summary['members'] as $entry) {
            $sum = bcadd($sum, $entry['net_balance_dzd'], 2);
        }

        $this->assertSame('0.00', $sum);
        $this->assertSame('66.66', $this->balanceService->getMemberNetBalanceDzd($group, $alice));
        $this->assertSame('-33.33', $this->balanceService->getMemberNetBalanceDzd($group, $bob));
        $this->assertSame('-33.33', $this->balanceService->getMemberNetBalanceDzd($group, $carol));
    }

    public function test_multiple_payers_custom_split_and_eur_conversion(): void
    {
        ['group' => $group, 'members' => [$alice, $bob, $carol]] = $this->createGroupWithUsers(3);

        // 100.00 EUR at 145.500000 DZD/EUR = 14550.00 DZD
        $expense = $this->expenseService->create($group, $alice, [
            'title' => 'Livraison meubles',
            'category' => 'Maison',
            'amount' => '100.00',
            'currency' => 'EUR',
            'exchange_rate' => '145.50',
            'split_type' => 'custom',
            'expense_date' => '2026-12-20',
            'payers' => [
                ['user_id' => $alice->id, 'amount_paid' => '40.00'],
                ['user_id' => $bob->id, 'amount_paid' => '60.00'],
            ],
            'shares' => [
                ['user_id' => $alice->id, 'share_amount' => '25.00'],
                ['user_id' => $bob->id, 'share_amount' => '25.00'],
                ['user_id' => $carol->id, 'share_amount' => '50.00'],
            ],
        ]);

        $this->assertSame('14550.00', (string) $expense->amount_dzd);
        $this->assertSame('145.500000', (string) $expense->exchange_rate);

        // Alice paid 40 EUR (5820 DZD), share 25 EUR (3637.50 DZD) -> +2182.50 DZD
        // Bob paid 60 EUR (8730 DZD), share 25 EUR (3637.50 DZD) -> +5092.50 DZD
        // Carol paid 0, share 50 EUR (7275.00 DZD) -> -7275.00 DZD
        $this->assertSame('2182.50', $this->balanceService->getMemberNetBalanceDzd($group, $alice));
        $this->assertSame('5092.50', $this->balanceService->getMemberNetBalanceDzd($group, $bob));
        $this->assertSame('-7275.00', $this->balanceService->getMemberNetBalanceDzd($group, $carol));

        $summary = $this->balanceService->getGroupBalancesSummary($group);
        $this->assertCount(2, $summary['simplified_debts']);
    }

    public function test_expense_rejects_mismatched_sums_and_non_members(): void
    {
        ['group' => $group, 'members' => [$alice, $bob]] = $this->createGroupWithUsers(2);
        $outsider = User::factory()->create();

        // Payer sum != amount
        try {
            $this->expenseService->create($group, $alice, [
                'title' => 'Test',
                'amount' => '1000.00',
                'currency' => 'DZD',
                'split_type' => 'equal',
                'expense_date' => '2026-12-20',
                'payers' => [['user_id' => $alice->id, 'amount_paid' => '900.00']],
                'participant_ids' => [$alice->id, $bob->id],
            ]);
            $this->fail('Expected ValidationException for payer sum mismatch.');
        } catch (ValidationException $e) {
            $this->assertArrayHasKey('payers', $e->errors());
        }

        // Custom share sum != amount
        try {
            $this->expenseService->create($group, $alice, [
                'title' => 'Test',
                'amount' => '1000.00',
                'currency' => 'DZD',
                'split_type' => 'custom',
                'expense_date' => '2026-12-20',
                'payers' => [['user_id' => $alice->id, 'amount_paid' => '1000.00']],
                'shares' => [
                    ['user_id' => $alice->id, 'share_amount' => '400.00'],
                    ['user_id' => $bob->id, 'share_amount' => '500.00'],
                ],
            ]);
            $this->fail('Expected ValidationException for share sum mismatch.');
        } catch (ValidationException $e) {
            $this->assertArrayHasKey('shares', $e->errors());
        }

        // Non-member participant rejected
        try {
            $this->expenseService->create($group, $alice, [
                'title' => 'Test',
                'amount' => '1000.00',
                'currency' => 'DZD',
                'split_type' => 'equal',
                'expense_date' => '2026-12-20',
                'payers' => [['user_id' => $alice->id, 'amount_paid' => '1000.00']],
                'participant_ids' => [$alice->id, $outsider->id],
            ]);
            $this->fail('Expected ValidationException for non-member participant.');
        } catch (ValidationException $e) {
            $this->assertArrayHasKey('participant_ids', $e->errors());
        }
    }

    public function test_receipt_upload_replacement_and_deletion(): void
    {
        Storage::fake('local');
        ['group' => $group, 'members' => [$alice, $bob]] = $this->createGroupWithUsers(2);

        $file1 = UploadedFile::fake()->create('facture1.pdf', 120, 'application/pdf');

        $expense = $this->expenseService->create($group, $alice, [
            'title' => 'Facture Sonelgaz',
            'category' => 'Factures',
            'amount' => '4000.00',
            'currency' => 'DZD',
            'split_type' => 'equal',
            'expense_date' => '2026-12-20',
            'payers' => [['user_id' => $alice->id, 'amount_paid' => '4000.00']],
            'participant_ids' => [$alice->id, $bob->id],
        ], $file1);

        $path1 = $expense->receipt_path;
        $this->assertNotNull($path1);
        Storage::disk('local')->assertExists($path1);

        $file2 = UploadedFile::fake()->image('facture2.jpg');
        $updated = $this->expenseService->update($expense, $alice, [
            'title' => 'Facture Sonelgaz Maj',
            'category' => 'Factures',
            'amount' => '4200.00',
            'currency' => 'DZD',
            'split_type' => 'equal',
            'expense_date' => '2026-12-20',
            'payers' => [['user_id' => $alice->id, 'amount_paid' => '4200.00']],
            'participant_ids' => [$alice->id, $bob->id],
        ], $file2);

        $path2 = $updated->receipt_path;
        $this->assertNotSame($path1, $path2);
        Storage::disk('local')->assertMissing($path1);
        Storage::disk('local')->assertExists($path2);

        $this->expenseService->delete($updated, $alice);
        Storage::disk('local')->assertMissing($path2);
        $this->assertDatabaseMissing('expenses', ['id' => $expense->id]);
    }

    public function test_debt_simplification_reduces_transfers(): void
    {
        ['group' => $group, 'members' => [$alice, $bob, $carol]] = $this->createGroupWithUsers(3);

        // Alice pays 3000 for Alice & Bob -> Bob owes 1500
        $this->expenseService->create($group, $alice, [
            'title' => 'Courses 1',
            'amount' => '3000.00',
            'currency' => 'DZD',
            'split_type' => 'equal',
            'expense_date' => '2026-12-20',
            'payers' => [['user_id' => $alice->id, 'amount_paid' => '3000.00']],
            'participant_ids' => [$alice->id, $bob->id],
        ]);

        // Bob pays 3000 for Bob & Carol -> Carol owes 1500
        $this->expenseService->create($group, $bob, [
            'title' => 'Courses 2',
            'amount' => '3000.00',
            'currency' => 'DZD',
            'split_type' => 'equal',
            'expense_date' => '2026-12-20',
            'payers' => [['user_id' => $bob->id, 'amount_paid' => '3000.00']],
            'participant_ids' => [$bob->id, $carol->id],
        ]);

        // Net: Alice +1500, Bob 0, Carol -1500 => simplified to 1 transfer: Carol -> Alice (1500)
        $summary = $this->balanceService->getGroupBalancesSummary($group);
        $this->assertCount(1, $summary['simplified_debts']);
        $this->assertSame($carol->id, $summary['simplified_debts'][0]['from_user_id']);
        $this->assertSame($alice->id, $summary['simplified_debts'][0]['to_user_id']);
        $this->assertSame('1500.00', $summary['simplified_debts'][0]['amount_dzd']);
    }

    public function test_partial_and_total_settlements_pending_guards_and_confirm_refuse(): void
    {
        ['group' => $group, 'members' => [$alice, $bob]] = $this->createGroupWithUsers(2);

        // Alice pays 2000 for Alice & Bob -> Bob owes 1000.00
        $this->expenseService->create($group, $alice, [
            'title' => 'Loyer',
            'amount' => '2000.00',
            'currency' => 'DZD',
            'split_type' => 'equal',
            'expense_date' => '2026-12-20',
            'payers' => [['user_id' => $alice->id, 'amount_paid' => '2000.00']],
            'participant_ids' => [$alice->id, $bob->id],
        ]);

        // 1. Bob declares partial settlement of 400.00
        $s1 = $this->settlementService->declare($group, $bob, [
            'to_user_id' => $alice->id,
            'amount' => '400.00',
            'currency' => 'DZD',
            'payment_method' => 'cash',
        ]);
        $this->assertSame(Settlement::STATUS_PENDING, $s1->status);

        // Balance does NOT change while pending
        $this->assertSame('-1000.00', $this->balanceService->getMemberNetBalanceDzd($group, $bob));

        // 2. Bob cannot declare 700.00 while 400.00 is pending (max remaining is 600.00)
        try {
            $this->settlementService->declare($group, $bob, [
                'to_user_id' => $alice->id,
                'amount' => '700.00',
                'currency' => 'DZD',
            ]);
            $this->fail('Expected ValidationException when exceeding remaining debt.');
        } catch (ValidationException $e) {
            $this->assertArrayHasKey('amount', $e->errors());
        }

        // Bob cannot leave group while having debt or pending settlement
        $this->actingAs($bob)
            ->postJson("/api/groups/{$group->id}/leave")
            ->assertStatus(422);

        // 3. Only Alice (recipient) can confirm/refuse
        try {
            $this->settlementService->confirm($s1, $bob);
            $this->fail('Expected AuthorizationException when non-recipient confirms.');
        } catch (AuthorizationException) {
            $this->assertTrue(true);
        }

        // Alice confirms s1 -> Bob owes 600.00
        $this->settlementService->confirm($s1, $alice);
        $this->assertSame('-600.00', $this->balanceService->getMemberNetBalanceDzd($group, $bob));
        $this->assertSame('600.00', $this->balanceService->getMemberNetBalanceDzd($group, $alice));

        // 4. Bob declares 600.00, Alice refuses -> debt stays 600.00
        $s2 = $this->settlementService->declare($group, $bob, [
            'to_user_id' => $alice->id,
            'amount' => '600.00',
            'currency' => 'DZD',
        ]);
        $this->settlementService->refuse($s2, $alice);
        $this->assertSame('-600.00', $this->balanceService->getMemberNetBalanceDzd($group, $bob));

        // 5. Bob declares 600.00 again, Alice confirms -> settled (0.00) -> Bob can leave
        $s3 = $this->settlementService->declare($group, $bob, [
            'to_user_id' => $alice->id,
            'amount' => '600.00',
            'currency' => 'DZD',
        ]);
        $this->settlementService->confirm($s3, $alice);

        $this->assertSame('0.00', $this->balanceService->getMemberNetBalanceDzd($group, $bob));
        $this->assertFalse($this->balanceService->hasUnsettledBalances($group));
        $this->assertFalse($this->balanceService->hasPendingSettlements($group));

        $this->actingAs($bob)
            ->postJson("/api/groups/{$group->id}/leave")
            ->assertOk();
    }
}
