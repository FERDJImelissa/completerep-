<?php

namespace Tests\Feature\Notifications;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class NotificationTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_user_cannot_access_notifications(): void
    {
        $this->getJson('/api/notifications')->assertUnauthorized();
        $this->getJson('/api/notifications/unread-count')->assertUnauthorized();
        $this->postJson('/api/notifications/read-all')->assertUnauthorized();
    }

    public function test_all_six_events_notify_exact_recipients_and_isolate_accounts(): void
    {
        $admin = User::factory()->create(['name' => 'Melissa Ferdji']);
        $member = User::factory()->create(['name' => 'Amine Benali']);
        $outsider = User::factory()->create(['name' => 'Outsider']);

        // 1. Admin creates group & member joins via code -> admin gets member.joined, member does NOT
        $createRes = $this->actingAs($admin)->postJson('/api/groups', [
            'name' => 'Colocation Hydra',
            'category' => 'Colocation',
            'currency' => 'DZD',
        ])->assertCreated();

        $groupId = $createRes->json('data.id');
        $code = $createRes->json('data.invitation_code');

        $this->actingAs($member)->postJson('/api/invitations/join', [
            'code' => $code,
        ])->assertOk();

        $this->actingAs($admin)
            ->getJson('/api/notifications/unread-count')
            ->assertOk()
            ->assertJsonPath('unread_count', 1);

        $this->actingAs($member)
            ->getJson('/api/notifications/unread-count')
            ->assertOk()
            ->assertJsonPath('unread_count', 0);

        // 2. Admin creates expense -> member gets expense.created, admin does NOT
        $expRes = $this->actingAs($admin)->postJson("/api/groups/{$groupId}/expenses", [
            'title' => 'Courses',
            'category' => 'Courses',
            'amount' => '2000.00',
            'currency' => 'DZD',
            'split_type' => 'equal',
            'expense_date' => '2026-12-21',
            'payers' => [['user_id' => $admin->id, 'amount_paid' => '2000.00']],
            'participant_ids' => [$admin->id, $member->id],
        ])->assertCreated();

        $expenseId = $expRes->json('data.id');

        // 3. Admin updates expense -> member gets expense.updated
        $this->actingAs($admin)->putJson("/api/groups/{$groupId}/expenses/{$expenseId}", [
            'title' => 'Courses Maj',
            'category' => 'Courses',
            'amount' => '2400.00',
            'currency' => 'DZD',
            'split_type' => 'equal',
            'expense_date' => '2026-12-21',
            'payers' => [['user_id' => $admin->id, 'amount_paid' => '2400.00']],
            'participant_ids' => [$admin->id, $member->id],
        ])->assertOk();

        // 4. Member declares partial settlement -> admin gets settlement.declared
        $s1 = $this->actingAs($member)->postJson("/api/groups/{$groupId}/settlements", [
            'to_user_id' => $admin->id,
            'amount' => '500.00',
            'currency' => 'DZD',
            'payment_method' => 'cash',
        ])->assertCreated();
        $s1Id = $s1->json('data.id');

        // 5. Admin confirms s1 -> member gets settlement.completed
        $this->actingAs($admin)
            ->postJson("/api/groups/{$groupId}/settlements/{$s1Id}/confirm")
            ->assertOk();

        // 6. Member declares s2, admin refuses -> member gets settlement.refused
        $s2 = $this->actingAs($member)->postJson("/api/groups/{$groupId}/settlements", [
            'to_user_id' => $admin->id,
            'amount' => '300.00',
            'currency' => 'DZD',
        ])->assertCreated();
        $s2Id = $s2->json('data.id');

        $this->actingAs($admin)
            ->postJson("/api/groups/{$groupId}/settlements/{$s2Id}/refuse")
            ->assertOk();

        // Verify admin unread notifications: member.joined + 2 settlement.declared = 3
        $adminNotifs = $this->actingAs($admin)->getJson('/api/notifications')->assertOk();
        $adminTypes = collect($adminNotifs->json('data'))->pluck('type')->all();
        $this->assertContains('member.joined', $adminTypes);
        $this->assertContains('settlement.declared', $adminTypes);
        $this->assertCount(3, $adminTypes);

        // Verify member unread notifications: expense.created, expense.updated, settlement.completed, settlement.refused = 4
        $memberNotifs = $this->actingAs($member)->getJson('/api/notifications')->assertOk();
        $memberTypes = collect($memberNotifs->json('data'))->pluck('type')->all();
        $this->assertContains('expense.created', $memberTypes);
        $this->assertContains('expense.updated', $memberTypes);
        $this->assertContains('settlement.completed', $memberTypes);
        $this->assertContains('settlement.refused', $memberTypes);
        $this->assertCount(4, $memberTypes);

        $firstMemberNotifId = $memberNotifs->json('data.0.id');

        // Isolation: outsider and admin CANNOT mark member's notification as read
        $this->actingAs($outsider)
            ->postJson("/api/notifications/{$firstMemberNotifId}/read")
            ->assertNotFound();

        $this->actingAs($admin)
            ->postJson("/api/notifications/{$firstMemberNotifId}/read")
            ->assertNotFound();

        // Outsider sees 0 notifications
        $this->actingAs($outsider)
            ->getJson('/api/notifications')
            ->assertOk()
            ->assertJsonCount(0, 'data');

        // Member marks one notification as read -> unread_count drops from 4 to 3
        $this->actingAs($member)
            ->postJson("/api/notifications/{$firstMemberNotifId}/read")
            ->assertOk()
            ->assertJsonPath('data.is_read', true);

        $this->actingAs($member)
            ->getJson('/api/notifications/unread-count')
            ->assertOk()
            ->assertJsonPath('unread_count', 3);

        // Member marks all as read -> unread_count drops to 0
        $this->actingAs($member)
            ->postJson('/api/notifications/read-all')
            ->assertOk()
            ->assertJsonPath('unread_count', 0);

        $this->actingAs($member)
            ->getJson('/api/notifications/unread-count')
            ->assertOk()
            ->assertJsonPath('unread_count', 0);
    }
}
