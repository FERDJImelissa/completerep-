<?php

namespace Tests\Feature\Finance;

use App\Models\Group;
use App\Models\GroupMember;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class Phase3ApiTest extends TestCase
{
    use RefreshDatabase;

    /**
     * @return array{group: Group, admin: User, member1: User, member2: User, outsider: User}
     */
    private function seedGroupScenario(): array
    {
        $admin = User::factory()->create(['name' => 'Melissa Ferdji']);
        $member1 = User::factory()->create(['name' => 'Amine Benali']);
        $member2 = User::factory()->create(['name' => 'Yacine Merabet']);
        $outsider = User::factory()->create(['name' => 'Outsider User']);

        $group = Group::create([
            'name' => 'Colocation Hydra',
            'category' => 'Colocation',
            'currency' => 'DZD',
            'created_by' => $admin->id,
        ]);

        foreach ([$admin, $member1, $member2] as $idx => $user) {
            GroupMember::create([
                'group_id' => $group->id,
                'user_id' => $user->id,
                'role' => $idx === 0 ? GroupMember::ROLE_ADMIN : GroupMember::ROLE_MEMBER,
                'joined_at' => now(),
            ]);
        }

        return [
            'group' => $group,
            'admin' => $admin,
            'member1' => $member1,
            'member2' => $member2,
            'outsider' => $outsider,
        ];
    }

    public function test_expense_crud_permissions_filtering_and_receipt_access(): void
    {
        Storage::fake('local');
        ['group' => $group, 'admin' => $admin, 'member1' => $member1, 'member2' => $member2, 'outsider' => $outsider] = $this->seedGroupScenario();

        // Create expense by member1, paid by member1 & member2, split equally among all 3
        $receipt = UploadedFile::fake()->create('ticket.pdf', 200, 'application/pdf');

        $createResponse = $this->actingAs($member1)->post("/api/groups/{$group->id}/expenses", [
            'title' => 'Courses Carrefour',
            'description' => 'Courses semaine',
            'category' => 'Courses',
            'amount' => '3000.00',
            'currency' => 'DZD',
            'split_type' => 'equal',
            'expense_date' => '2026-12-20',
            'payers' => [
                ['user_id' => $member1->id, 'amount_paid' => '2000.00'],
                ['user_id' => $member2->id, 'amount_paid' => '1000.00'],
            ],
            'participant_ids' => [$admin->id, $member1->id, $member2->id],
            'receipt' => $receipt,
        ], ['Accept' => 'application/json']);

        $createResponse->assertCreated()
            ->assertJsonPath('data.title', 'Courses Carrefour')
            ->assertJsonPath('data.has_receipt', true)
            ->assertJsonPath('data.amount_dzd', '3000.00');

        $expenseId = $createResponse->json('data.id');

        // List & filter expenses
        $this->actingAs($admin)
            ->getJson("/api/groups/{$group->id}/expenses?category=Courses&search=Carrefour")
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->actingAs($admin)
            ->getJson("/api/groups/{$group->id}/expenses?category=Logement")
            ->assertOk()
            ->assertJsonCount(0, 'data');

        // Show expense
        $this->actingAs($member2)
            ->getJson("/api/groups/{$group->id}/expenses/{$expenseId}")
            ->assertOk()
            ->assertJsonPath('data.can_edit', true); // member2 is a payer

        // Outsider cannot view expense or receipt
        $this->actingAs($outsider)
            ->getJson("/api/groups/{$group->id}/expenses/{$expenseId}")
            ->assertForbidden();

        $this->actingAs($outsider)
            ->get("/api/groups/{$group->id}/expenses/{$expenseId}/receipt")
            ->assertForbidden();

        // Member can access receipt
        $this->actingAs($admin)
            ->get("/api/groups/{$group->id}/expenses/{$expenseId}/receipt")
            ->assertOk();

        // Create another expense where member2 is neither creator nor payer -> cannot edit/delete
        $adminExpense = $this->actingAs($admin)->postJson("/api/groups/{$group->id}/expenses", [
            'title' => 'Loyer Décembre',
            'category' => 'Logement',
            'amount' => '60000.00',
            'currency' => 'DZD',
            'split_type' => 'equal',
            'expense_date' => '2026-12-01',
            'payers' => [['user_id' => $admin->id, 'amount_paid' => '60000.00']],
            'participant_ids' => [$admin->id, $member1->id, $member2->id],
        ])->assertCreated();

        $adminExpenseId = $adminExpense->json('data.id');

        $this->actingAs($member2)
            ->putJson("/api/groups/{$group->id}/expenses/{$adminExpenseId}", [
                'title' => 'Tentative',
                'category' => 'Logement',
                'amount' => '60000.00',
                'currency' => 'DZD',
                'split_type' => 'equal',
                'expense_date' => '2026-12-01',
                'payers' => [['user_id' => $admin->id, 'amount_paid' => '60000.00']],
                'participant_ids' => [$admin->id, $member1->id, $member2->id],
            ])
            ->assertForbidden();

        $this->actingAs($member2)
            ->deleteJson("/api/groups/{$group->id}/expenses/{$adminExpenseId}")
            ->assertForbidden();

        // Payer (member2) can update member1's expense; admin can delete it
        $this->actingAs($member2)
            ->putJson("/api/groups/{$group->id}/expenses/{$expenseId}", [
                'title' => 'Courses Carrefour Maj',
                'category' => 'Courses',
                'amount' => '3000.00',
                'currency' => 'DZD',
                'split_type' => 'equal',
                'expense_date' => '2026-12-20',
                'payers' => [
                    ['user_id' => $member1->id, 'amount_paid' => '2000.00'],
                    ['user_id' => $member2->id, 'amount_paid' => '1000.00'],
                ],
                'participant_ids' => [$admin->id, $member1->id, $member2->id],
            ])
            ->assertOk()
            ->assertJsonPath('data.title', 'Courses Carrefour Maj');

        $this->actingAs($admin)
            ->deleteJson("/api/groups/{$group->id}/expenses/{$expenseId}")
            ->assertNoContent();
    }

    public function test_expense_validation_rejects_invalid_payload_and_oversized_receipt(): void
    {
        Storage::fake('local');
        ['group' => $group, 'admin' => $admin] = $this->seedGroupScenario();

        $oversized = UploadedFile::fake()->create('huge.pdf', 6000, 'application/pdf');

        $this->actingAs($admin)->post("/api/groups/{$group->id}/expenses", [
            'title' => '',
            'amount' => '-50',
            'currency' => 'GBP',
            'category' => 'Invalid',
            'split_type' => 'equal',
            'expense_date' => 'not-a-date',
            'payers' => [],
            'participant_ids' => [],
            'receipt' => $oversized,
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors([
                'title',
                'amount',
                'currency',
                'category',
                'expense_date',
                'payers',
                'receipt',
            ]);
    }

    public function test_balances_settlements_and_activity_filters_work_end_to_end(): void
    {
        ['group' => $group, 'admin' => $admin, 'member1' => $member1, 'member2' => $member2, 'outsider' => $outsider] = $this->seedGroupScenario();

        // Admin pays 9000 DZD for all 3 -> Admin +6000, Member1 -3000, Member2 -3000
        $this->actingAs($admin)->postJson("/api/groups/{$group->id}/expenses", [
            'title' => 'Internet & Eau',
            'category' => 'Factures',
            'amount' => '9000.00',
            'currency' => 'DZD',
            'split_type' => 'equal',
            'expense_date' => '2026-12-20',
            'payers' => [['user_id' => $admin->id, 'amount_paid' => '9000.00']],
            'participant_ids' => [$admin->id, $member1->id, $member2->id],
        ])->assertCreated();

        // Check balances from member1's perspective
        $this->actingAs($member1)
            ->getJson("/api/groups/{$group->id}/balances")
            ->assertOk()
            ->assertJsonPath('data.total_expenses_dzd', '9000.00')
            ->assertJsonPath('data.total_outstanding_debt_dzd', '6000.00')
            ->assertJsonPath('data.user_net_balance_dzd', '-3000.00')
            ->assertJsonPath('data.user_to_pay_dzd', '3000.00')
            ->assertJsonPath('data.user_to_receive_dzd', '0.00')
            ->assertJsonCount(2, 'data.simplified_debts');

        // Member1 declares partial settlement of 1000.00 to admin
        $s1Response = $this->actingAs($member1)->postJson("/api/groups/{$group->id}/settlements", [
            'to_user_id' => $admin->id,
            'amount' => '1000.00',
            'currency' => 'DZD',
            'payment_method' => 'ccp',
            'note' => 'Virement CCP',
        ])->assertCreated()
            ->assertJsonPath('data.status', 'pending');

        $s1Id = $s1Response->json('data.id');

        // Member2 cannot confirm admin's settlement
        $this->actingAs($member2)
            ->postJson("/api/groups/{$group->id}/settlements/{$s1Id}/confirm")
            ->assertForbidden();

        // Admin confirms s1
        $this->actingAs($admin)
            ->postJson("/api/groups/{$group->id}/settlements/{$s1Id}/confirm")
            ->assertOk()
            ->assertJsonPath('data.status', 'completed');

        // Member2 declares 500.00, admin refuses
        $s2Response = $this->actingAs($member2)->postJson("/api/groups/{$group->id}/settlements", [
            'to_user_id' => $admin->id,
            'amount' => '500.00',
            'currency' => 'DZD',
            'payment_method' => 'cash',
        ])->assertCreated();

        $s2Id = $s2Response->json('data.id');

        $this->actingAs($admin)
            ->postJson("/api/groups/{$group->id}/settlements/{$s2Id}/refuse")
            ->assertOk()
            ->assertJsonPath('data.status', 'refused');

        // Filter settlements by status
        $this->actingAs($admin)
            ->getJson("/api/groups/{$group->id}/settlements?status=completed")
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->actingAs($admin)
            ->getJson("/api/groups/{$group->id}/settlements?status=refused")
            ->assertOk()
            ->assertJsonCount(1, 'data');

        // Activity logs filtering
        $this->actingAs($admin)
            ->getJson("/api/groups/{$group->id}/activity?category=expenses")
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->actingAs($admin)
            ->getJson("/api/groups/{$group->id}/activity?category=settlements")
            ->assertOk()
            ->assertJsonCount(4, 'data'); // 2 declared + 1 completed + 1 refused

        // Outsider forbidden on balances, settlements & activity
        $this->actingAs($outsider)->getJson("/api/groups/{$group->id}/balances")->assertForbidden();
        $this->actingAs($outsider)->getJson("/api/groups/{$group->id}/settlements")->assertForbidden();
        $this->actingAs($outsider)->getJson("/api/groups/{$group->id}/activity")->assertForbidden();
    }
}
