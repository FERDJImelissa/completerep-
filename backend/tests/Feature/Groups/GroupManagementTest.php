<?php

namespace Tests\Feature\Groups;

use App\Models\Group;
use App\Models\GroupMember;
use App\Models\User;
use App\Services\ExpenseService;
use App\Services\GroupBalanceService;
use App\Services\SettlementService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Mockery;
use Tests\TestCase;

class GroupManagementTest extends TestCase
{
    use RefreshDatabase;

    private function createGroupWithMembers(User $admin, array $members = []): Group
    {
        $group = Group::create([
            'name' => 'Colocation Hydra',
            'description' => 'Appartement Alger',
            'category' => 'Colocation',
            'currency' => 'DZD',
            'created_by' => $admin->id,
        ]);

        GroupMember::create([
            'group_id' => $group->id,
            'user_id' => $admin->id,
            'role' => GroupMember::ROLE_ADMIN,
            'joined_at' => now(),
        ]);

        foreach ($members as $member) {
            GroupMember::create([
                'group_id' => $group->id,
                'user_id' => $member->id,
                'role' => GroupMember::ROLE_MEMBER,
                'joined_at' => now(),
            ]);
        }

        return $group;
    }

    public function test_unauthenticated_user_cannot_access_groups(): void
    {
        $this->getJson('/api/groups')->assertUnauthorized();
        $this->postJson('/api/groups', ['name' => 'Test', 'currency' => 'DZD'])->assertUnauthorized();
    }

    public function test_user_can_create_group_and_becomes_admin_with_activity_log(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->postJson('/api/groups', [
            'name' => 'Colocation Hydra',
            'description' => 'Loyer et courses',
            'category' => 'Colocation',
            'currency' => 'DZD',
            'start_date' => '2026-01-01',
            'end_date' => '2026-12-31',
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.name', 'Colocation Hydra')
            ->assertJsonPath('data.current_user_role', 'admin')
            ->assertJsonPath('data.membersCount', 1);

        $groupId = $response->json('data.id');

        $this->assertDatabaseHas('group_members', [
            'group_id' => $groupId,
            'user_id' => $user->id,
            'role' => 'admin',
        ]);

        $this->assertDatabaseHas('activity_logs', [
            'group_id' => $groupId,
            'actor_id' => $user->id,
            'action' => 'group.created',
        ]);

        $invitationCode = $response->json('data.invitation_code');
        $this->assertNotNull($invitationCode);
        $this->assertMatchesRegularExpression('/^COLOC-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/', $invitationCode);

        $this->assertDatabaseHas('group_invitations', [
            'group_id' => $groupId,
            'invited_by' => $user->id,
            'code' => $invitationCode,
            'status' => 'pending',
        ]);

        // Re-fetching group details returns the exact same persisted code without regenerating
        $showResponse = $this->actingAs($user)->getJson("/api/groups/{$groupId}");
        $showResponse->assertOk()
            ->assertJsonPath('data.invitation_code', $invitationCode);

        // Unauthorized user cannot view group or its invitation code
        $outsider = User::factory()->create();
        $this->actingAs($outsider)->getJson("/api/groups/{$groupId}")->assertForbidden();
    }

    public function test_group_creation_validates_fields(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->postJson('/api/groups', [
            'name' => 'AB',
            'currency' => 'GBP',
            'start_date' => '2026-05-10',
            'end_date' => '2026-05-01',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['name', 'currency', 'end_date']);
    }

    public function test_user_only_lists_and_views_groups_they_belong_to(): void
    {
        $alice = User::factory()->create();
        $bob = User::factory()->create();

        $aliceGroup = $this->createGroupWithMembers($alice);
        $bobGroup = $this->createGroupWithMembers($bob);

        $listResponse = $this->actingAs($alice)->getJson('/api/groups');
        $listResponse->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $aliceGroup->id);

        $this->actingAs($alice)->getJson("/api/groups/{$aliceGroup->id}")->assertOk();
        $this->actingAs($alice)->getJson("/api/groups/{$bobGroup->id}")->assertForbidden();
    }

    public function test_only_admin_can_update_group(): void
    {
        $admin = User::factory()->create();
        $member = User::factory()->create();
        $group = $this->createGroupWithMembers($admin, [$member]);

        $this->actingAs($member)->putJson("/api/groups/{$group->id}", [
            'name' => 'Hacked Name',
        ])->assertForbidden();

        $this->actingAs($admin)->putJson("/api/groups/{$group->id}", [
            'name' => 'Colocation Hydra Modifiée',
            'currency' => 'EUR',
        ])->assertOk()
            ->assertJsonPath('data.name', 'Colocation Hydra Modifiée')
            ->assertJsonPath('data.currency', 'EUR');

        $this->assertDatabaseHas('activity_logs', [
            'group_id' => $group->id,
            'actor_id' => $admin->id,
            'action' => 'group.updated',
        ]);
    }

    public function test_admin_must_transfer_role_before_leaving_group(): void
    {
        $admin = User::factory()->create();
        $member = User::factory()->create();
        $outsider = User::factory()->create();
        $group = $this->createGroupWithMembers($admin, [$member]);

        // Admin cannot leave before transferring role
        $this->actingAs($admin)
            ->postJson("/api/groups/{$group->id}/leave")
            ->assertStatus(422);

        // Non-admin cannot transfer admin role
        $this->actingAs($member)
            ->postJson("/api/groups/{$group->id}/transfer-admin", [
                'new_admin_id' => $member->id,
            ])
            ->assertForbidden();

        // Cannot transfer to non-member
        $this->actingAs($admin)
            ->postJson("/api/groups/{$group->id}/transfer-admin", [
                'new_admin_id' => $outsider->id,
            ])
            ->assertStatus(422);

        // Admin transfers role to member
        $this->actingAs($admin)
            ->postJson("/api/groups/{$group->id}/transfer-admin", [
                'new_admin_id' => $member->id,
            ])
            ->assertOk()
            ->assertJsonPath('data.current_user_role', 'member');

        $this->assertDatabaseHas('group_members', [
            'group_id' => $group->id,
            'user_id' => $member->id,
            'role' => 'admin',
        ]);

        $this->assertDatabaseHas('activity_logs', [
            'group_id' => $group->id,
            'actor_id' => $admin->id,
            'action' => 'member.role_transferred',
        ]);

        // Former admin can now leave
        $this->actingAs($admin)
            ->postJson("/api/groups/{$group->id}/leave")
            ->assertOk();

        $this->assertDatabaseMissing('group_members', [
            'group_id' => $group->id,
            'user_id' => $admin->id,
        ]);

        $this->assertDatabaseHas('activity_logs', [
            'group_id' => $group->id,
            'actor_id' => $admin->id,
            'action' => 'member.left',
        ]);
    }

    public function test_member_cannot_leave_when_balance_is_non_zero(): void
    {
        $admin = User::factory()->create();
        $member = User::factory()->create();
        $group = $this->createGroupWithMembers($admin, [$member]);

        $mock = Mockery::mock(GroupBalanceService::class);
        $mock->shouldReceive('getMemberNetBalanceDzd')
            ->once()
            ->andReturn('-1500.00');
        $this->app->instance(GroupBalanceService::class, $mock);

        $this->actingAs($member)
            ->postJson("/api/groups/{$group->id}/leave")
            ->assertStatus(422);

        $this->assertDatabaseHas('group_members', [
            'group_id' => $group->id,
            'user_id' => $member->id,
        ]);
    }

    public function test_admin_can_remove_settled_member_and_cannot_remove_unsettled_member(): void
    {
        $admin = User::factory()->create();
        $member1 = User::factory()->create();
        $member2 = User::factory()->create();
        $group = $this->createGroupWithMembers($admin, [$member1, $member2]);

        // Non-admin cannot remove member
        $this->actingAs($member1)
            ->deleteJson("/api/groups/{$group->id}/members/{$member2->id}")
            ->assertForbidden();

        // Admin removes member1 (balance 0.00)
        $this->actingAs($admin)
            ->deleteJson("/api/groups/{$group->id}/members/{$member1->id}")
            ->assertOk()
            ->assertJsonPath('data.membersCount', 2);

        $this->assertDatabaseMissing('group_members', [
            'group_id' => $group->id,
            'user_id' => $member1->id,
        ]);

        $this->assertDatabaseHas('activity_logs', [
            'group_id' => $group->id,
            'actor_id' => $admin->id,
            'action' => 'member.removed',
        ]);

        // Cannot remove member2 when unsettled
        $mock = Mockery::mock(GroupBalanceService::class);
        $mock->shouldReceive('getMemberNetBalanceDzd')
            ->once()
            ->andReturn('500.00');
        $this->app->instance(GroupBalanceService::class, $mock);

        $this->actingAs($admin)
            ->deleteJson("/api/groups/{$group->id}/members/{$member2->id}")
            ->assertStatus(422);
    }

    public function test_group_deletion_respects_permissions_and_balance_rules(): void
    {
        $admin = User::factory()->create();
        $member = User::factory()->create();
        $group = $this->createGroupWithMembers($admin, [$member]);

        // Member cannot delete
        $this->actingAs($member)
            ->deleteJson("/api/groups/{$group->id}")
            ->assertForbidden();

        // Admin cannot delete if unsettled balances exist
        $mock = Mockery::mock(GroupBalanceService::class);
        $mock->shouldReceive('hasUnsettledBalances')
            ->once()
            ->andReturn(true);
        $this->app->instance(GroupBalanceService::class, $mock);

        $this->actingAs($admin)
            ->deleteJson("/api/groups/{$group->id}")
            ->assertStatus(422);

        // Reset balance service to default (0.00 / settled) -> admin can delete
        $this->app->instance(GroupBalanceService::class, new GroupBalanceService());

        $this->actingAs($admin)
            ->deleteJson("/api/groups/{$group->id}")
            ->assertNoContent();

        $this->assertDatabaseMissing('groups', ['id' => $group->id]);
    }

    public function test_sole_admin_can_leave_group_without_transferring_role(): void
    {
        $admin = User::factory()->create();
        $group = $this->createGroupWithMembers($admin);

        $this->actingAs($admin)
            ->postJson("/api/groups/{$group->id}/leave")
            ->assertOk();

        $this->assertDatabaseMissing('group_members', [
            'group_id' => $group->id,
            'user_id' => $admin->id,
        ]);

        $this->assertDatabaseMissing('groups', [
            'id' => $group->id,
        ]);
    }

    public function test_group_resource_returns_real_balance_for_each_member(): void
    {
        $admin = User::factory()->create();
        $member1 = User::factory()->create();
        $member2 = User::factory()->create();
        $group = $this->createGroupWithMembers($admin, [$member1, $member2]);

        $expenseService = app(ExpenseService::class);
        $settlementService = app(SettlementService::class);

        // Admin pays 3000 DZD equally for all 3 -> Admin +2000, Member1 -1000, Member2 -1000
        $expenseService->create($group, $admin, [
            'title' => 'Courses',
            'category' => 'Courses',
            'amount' => '3000.00',
            'currency' => 'DZD',
            'split_type' => 'equal',
            'expense_date' => '2026-12-21',
            'payers' => [['user_id' => $admin->id, 'amount_paid' => '3000.00']],
            'participant_ids' => [$admin->id, $member1->id, $member2->id],
        ]);

        // Member1 pays 400 DZD to Admin (confirmed) -> Admin +1600, Member1 -600, Member2 -1000
        $s1 = $settlementService->declare($group, $member1, [
            'to_user_id' => $admin->id,
            'amount' => '400.00',
            'currency' => 'DZD',
        ]);
        $settlementService->confirm($s1, $admin);

        // Check GET /api/groups and GET /api/groups/{id} for each member
        $this->actingAs($admin)
            ->getJson('/api/groups')
            ->assertOk()
            ->assertJsonPath('data.0.balance', 1600)
            ->assertJsonPath('data.0.balance_dzd', '1600.00');

        $this->actingAs($member1)
            ->getJson('/api/groups')
            ->assertOk()
            ->assertJsonPath('data.0.balance', -600)
            ->assertJsonPath('data.0.balance_dzd', '-600.00');

        $this->actingAs($member2)
            ->getJson("/api/groups/{$group->id}")
            ->assertOk()
            ->assertJsonPath('data.balance', -1000)
            ->assertJsonPath('data.balance_dzd', '-1000.00');
    }
}
