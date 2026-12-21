<?php

namespace Tests\Feature\Dashboard;

use App\Models\Group;
use App\Models\GroupMember;
use App\Models\User;
use App\Services\ExpenseService;
use App\Services\SettlementService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_user_cannot_access_dashboard(): void
    {
        $this->getJson('/api/dashboard')->assertUnauthorized();
    }

    public function test_empty_dashboard_returns_zero_stats_for_new_user(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->getJson('/api/dashboard')
            ->assertOk()
            ->assertJsonPath('data.summary.total_to_pay_dzd', '0.00')
            ->assertJsonPath('data.summary.total_to_receive_dzd', '0.00')
            ->assertJsonPath('data.summary.net_balance_dzd', '0.00')
            ->assertJsonPath('data.summary.total_paid_dzd', '0.00')
            ->assertJsonPath('data.summary.month_expenses_dzd', '0.00')
            ->assertJsonCount(6, 'data.monthly_expenses')
            ->assertJsonCount(0, 'data.categories')
            ->assertJsonCount(0, 'data.pending_settlements')
            ->assertJsonCount(0, 'data.groups');
    }

    public function test_dashboard_computes_real_balances_monthly_charts_categories_pending_settlements_and_isolates_users(): void
    {
        $alice = User::factory()->create(['name' => 'Alice']);
        $bob = User::factory()->create(['name' => 'Bob']);
        $outsider = User::factory()->create(['name' => 'Outsider']);

        $group1 = Group::create([
            'name' => 'Coloc Alger',
            'category' => 'Colocation',
            'currency' => 'DZD',
            'created_by' => $alice->id,
        ]);
        GroupMember::create(['group_id' => $group1->id, 'user_id' => $alice->id, 'role' => GroupMember::ROLE_ADMIN, 'joined_at' => now()]);
        GroupMember::create(['group_id' => $group1->id, 'user_id' => $bob->id, 'role' => GroupMember::ROLE_MEMBER, 'joined_at' => now()]);

        $outsiderGroup = Group::create([
            'name' => 'Groupe Secret',
            'category' => 'Voyage',
            'currency' => 'DZD',
            'created_by' => $outsider->id,
        ]);
        GroupMember::create(['group_id' => $outsiderGroup->id, 'user_id' => $outsider->id, 'role' => GroupMember::ROLE_ADMIN, 'joined_at' => now()]);

        $expenseService = app(ExpenseService::class);

        // Current month expense in group1: Alice pays 4000 DZD for Alice & Bob (Courses)
        $expenseService->create($group1, $alice, [
            'title' => 'Courses',
            'category' => 'Courses',
            'amount' => '4000.00',
            'currency' => 'DZD',
            'split_type' => 'equal',
            'expense_date' => now()->format('Y-m-d'),
            'payers' => [['user_id' => $alice->id, 'amount_paid' => '4000.00']],
            'participant_ids' => [$alice->id, $bob->id],
        ]);

        // Outsider expense in outsiderGroup (must never leak into Alice or Bob's dashboard)
        $expenseService->create($outsiderGroup, $outsider, [
            'title' => 'Billet Avion',
            'category' => 'Transport',
            'amount' => '50000.00',
            'currency' => 'DZD',
            'split_type' => 'equal',
            'expense_date' => now()->format('Y-m-d'),
            'payers' => [['user_id' => $outsider->id, 'amount_paid' => '50000.00']],
            'participant_ids' => [$outsider->id],
        ]);

        // Bob declares a pending settlement of 1000 DZD to Alice
        app(SettlementService::class)->declare($group1, $bob, [
            'to_user_id' => $alice->id,
            'amount' => '1000.00',
            'currency' => 'DZD',
            'payment_method' => 'cash',
        ]);

        // Alice's dashboard: to_receive 2000.00, total_paid 4000.00, month_expenses 4000.00, 1 pending settlement to confirm
        $aliceDash = $this->actingAs($alice)->getJson('/api/dashboard')->assertOk();
        $aliceDash->assertJsonPath('data.summary.total_to_receive_dzd', '2000.00')
            ->assertJsonPath('data.summary.total_to_pay_dzd', '0.00')
            ->assertJsonPath('data.summary.net_balance_dzd', '2000.00')
            ->assertJsonPath('data.summary.total_paid_dzd', '4000.00')
            ->assertJsonPath('data.summary.month_expenses_dzd', '4000.00')
            ->assertJsonPath('data.categories.0.label', 'Courses')
            ->assertJsonPath('data.categories.0.percent', '100.0')
            ->assertJsonCount(1, 'data.pending_settlements')
            ->assertJsonCount(1, 'data.groups')
            ->assertJsonPath('data.groups.0.balance', 2000);

        // Bob's dashboard: to_pay 2000.00, 0 pending settlements to confirm (he is the sender)
        $bobDash = $this->actingAs($bob)->getJson('/api/dashboard')->assertOk();
        $bobDash->assertJsonPath('data.summary.total_to_pay_dzd', '2000.00')
            ->assertJsonPath('data.summary.total_to_receive_dzd', '0.00')
            ->assertJsonPath('data.summary.net_balance_dzd', '-2000.00')
            ->assertJsonPath('data.summary.total_paid_dzd', '0.00')
            ->assertJsonCount(0, 'data.pending_settlements')
            ->assertJsonPath('data.groups.0.balance', -2000);
    }
}
