<?php

namespace Tests\Feature\Settings;

use App\Models\Group;
use App\Models\GroupMember;
use App\Models\User;
use App\Services\ExpenseService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class SettingsTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_user_cannot_access_settings(): void
    {
        $this->getJson('/api/settings')->assertUnauthorized();
        $this->putJson('/api/settings/preferences', [])->assertUnauthorized();
        $this->deleteJson('/api/settings/account', [])->assertUnauthorized();
    }

    public function test_preferences_and_notification_toggles_persist_and_control_in_app_notifications(): void
    {
        $admin = User::factory()->create([
            'in_app_notifications_enabled' => true,
        ]);
        $member = User::factory()->create([
            'in_app_notifications_enabled' => true,
        ]);

        // Update preferences for member (disable in_app_notifications_enabled, set EUR)
        $this->actingAs($member)
            ->putJson('/api/settings/preferences', [
                'locale' => 'fr',
                'default_currency' => 'EUR',
                'email_notifications_enabled' => false,
                'in_app_notifications_enabled' => false,
            ])
            ->assertOk()
            ->assertJsonPath('data.default_currency', 'EUR')
            ->assertJsonPath('data.email_notifications_enabled', false)
            ->assertJsonPath('data.in_app_notifications_enabled', false);

        $this->actingAs($member)
            ->getJson('/api/settings')
            ->assertOk()
            ->assertJsonPath('data.preferences.locale', 'fr')
            ->assertJsonPath('data.preferences.default_currency', 'EUR')
            ->assertJsonPath('data.preferences.email_notifications_enabled', false)
            ->assertJsonPath('data.preferences.in_app_notifications_enabled', false);

        $this->actingAs($member)
            ->getJson('/api/user')
            ->assertOk()
            ->assertJsonPath('default_currency', 'EUR');

        // Create a group and add an expense -> member should NOT receive an in-app notification
        $group = Group::create([
            'name' => 'Colocation Test',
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
        GroupMember::create([
            'group_id' => $group->id,
            'user_id' => $member->id,
            'role' => GroupMember::ROLE_MEMBER,
            'joined_at' => now(),
        ]);

        app(ExpenseService::class)->create($group, $admin, [
            'title' => 'Courses',
            'category' => 'Courses',
            'amount' => '1000.00',
            'currency' => 'DZD',
            'split_type' => 'equal',
            'expense_date' => '2026-12-21',
            'payers' => [['user_id' => $admin->id, 'amount_paid' => '1000.00']],
            'participant_ids' => [$admin->id, $member->id],
        ]);

        $this->actingAs($member)
            ->getJson('/api/notifications/unread-count')
            ->assertOk()
            ->assertJsonPath('unread_count', 0);

        // Re-enable in_app_notifications_enabled -> next expense notifies member
        $this->actingAs($member)
            ->putJson('/api/settings/preferences', [
                'locale' => 'fr',
                'default_currency' => 'DZD',
                'email_notifications_enabled' => true,
                'in_app_notifications_enabled' => true,
            ])
            ->assertOk();

        app(ExpenseService::class)->create($group, $admin, [
            'title' => 'Facture',
            'category' => 'Factures',
            'amount' => '500.00',
            'currency' => 'DZD',
            'split_type' => 'equal',
            'expense_date' => '2026-12-21',
            'payers' => [['user_id' => $admin->id, 'amount_paid' => '500.00']],
            'participant_ids' => [$admin->id, $member->id],
        ]);

        $this->actingAs($member)
            ->getJson('/api/notifications/unread-count')
            ->assertOk()
            ->assertJsonPath('unread_count', 1);
    }

    public function test_account_deletion_blocks_unsettled_or_sole_admin_and_protects_other_members_data(): void
    {
        $admin = User::factory()->create([
            'password' => Hash::make('Password123'),
        ]);
        $member = User::factory()->create([
            'password' => Hash::make('Password123'),
        ]);

        $group = Group::create([
            'name' => 'Colocation Hydra',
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
        GroupMember::create([
            'group_id' => $group->id,
            'user_id' => $member->id,
            'role' => GroupMember::ROLE_MEMBER,
            'joined_at' => now(),
        ]);

        // Wrong password rejected
        $this->actingAs($admin)
            ->deleteJson('/api/settings/account', [
                'current_password' => 'WrongPass1',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['current_password']);

        // Admin of multi-member group cannot delete account without transferring admin role
        $this->actingAs($admin)
            ->deleteJson('/api/settings/account', [
                'current_password' => 'Password123',
            ])
            ->assertStatus(422);

        // Add expense -> member has unsettled debt (-1000 DZD) -> member cannot delete account
        $expense = app(ExpenseService::class)->create($group, $admin, [
            'title' => 'Courses',
            'category' => 'Courses',
            'amount' => '2000.00',
            'currency' => 'DZD',
            'split_type' => 'equal',
            'expense_date' => '2026-12-21',
            'payers' => [['user_id' => $admin->id, 'amount_paid' => '2000.00']],
            'participant_ids' => [$admin->id, $member->id],
        ]);

        $this->actingAs($member)
            ->deleteJson('/api/settings/account', [
                'current_password' => 'Password123',
            ])
            ->assertStatus(422);

        // Other member's expense and group remain intact
        $this->assertDatabaseHas('expenses', ['id' => $expense->id]);
        $this->assertDatabaseHas('groups', ['id' => $group->id]);
    }

    public function test_settled_user_without_shared_financial_history_can_delete_account(): void
    {
        $user = User::factory()->create([
            'password' => Hash::make('Password123'),
        ]);

        // Sole member of a settled group
        $group = Group::create([
            'name' => 'Mon Groupe Solo',
            'category' => 'Autre',
            'currency' => 'DZD',
            'created_by' => $user->id,
        ]);
        GroupMember::create([
            'group_id' => $group->id,
            'user_id' => $user->id,
            'role' => GroupMember::ROLE_ADMIN,
            'joined_at' => now(),
        ]);

        $this->actingAs($user)
            ->deleteJson('/api/settings/account', [
                'current_password' => 'Password123',
            ])
            ->assertOk();

        $this->assertDatabaseMissing('users', ['id' => $user->id]);
        $this->assertDatabaseMissing('groups', ['id' => $group->id]);
    }

    public function test_user_who_left_group_with_financial_history_cannot_delete_account(): void
    {
        $admin = User::factory()->create([
            'password' => Hash::make('Password123'),
        ]);
        $member = User::factory()->create([
            'password' => Hash::make('Password123'),
        ]);

        $group = Group::create([
            'name' => 'Coloc Alger',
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
        $memberRow = GroupMember::create([
            'group_id' => $group->id,
            'user_id' => $member->id,
            'role' => GroupMember::ROLE_MEMBER,
            'joined_at' => now(),
        ]);

        // Create and settle an expense so member's net balance is 0, then remove membership
        $expense = app(ExpenseService::class)->create($group, $member, [
            'title' => 'Courses',
            'category' => 'Courses',
            'amount' => '1000.00',
            'currency' => 'DZD',
            'split_type' => 'equal',
            'expense_date' => '2026-12-21',
            'payers' => [['user_id' => $member->id, 'amount_paid' => '1000.00']],
            'participant_ids' => [$admin->id, $member->id],
        ]);

        // Simulate settled balance via completed settlement, then member leaves group
        \App\Models\Settlement::create([
            'group_id' => $group->id,
            'from_user_id' => $admin->id,
            'to_user_id' => $member->id,
            'amount' => '500.00',
            'currency' => 'DZD',
            'exchange_rate' => '1.000000',
            'amount_dzd' => '500.00',
            'payment_method' => 'cash',
            'status' => 'completed',
            'responded_at' => now(),
        ]);
        $memberRow->delete();

        $this->actingAs($member)
            ->deleteJson('/api/settings/account', [
                'current_password' => 'Password123',
            ])
            ->assertStatus(422)
            ->assertJsonFragment([
                'message' => 'Impossible de supprimer votre compte : vous possédez un historique financier (dépenses ou remboursements) qui doit être conservé pour les autres membres.',
            ]);

        $this->assertDatabaseHas('users', ['id' => $member->id]);
        $this->assertDatabaseHas('expenses', ['id' => $expense->id]);
        $this->assertDatabaseHas('expense_payers', ['expense_id' => $expense->id, 'user_id' => $member->id]);
    }

    public function test_sole_member_of_group_with_solo_expenses_can_delete_account(): void
    {
        $user = User::factory()->create([
            'password' => Hash::make('Password123'),
        ]);

        $group = Group::create([
            'name' => 'Solo Expense Group',
            'category' => 'Autre',
            'currency' => 'DZD',
            'created_by' => $user->id,
        ]);
        GroupMember::create([
            'group_id' => $group->id,
            'user_id' => $user->id,
            'role' => GroupMember::ROLE_ADMIN,
            'joined_at' => now(),
        ]);

        $expense = app(ExpenseService::class)->create($group, $user, [
            'title' => 'Achat solo',
            'category' => 'Courses',
            'amount' => '500.00',
            'currency' => 'DZD',
            'split_type' => 'equal',
            'expense_date' => '2026-12-21',
            'payers' => [['user_id' => $user->id, 'amount_paid' => '500.00']],
            'participant_ids' => [$user->id],
        ]);

        $this->actingAs($user)
            ->deleteJson('/api/settings/account', [
                'current_password' => 'Password123',
            ])
            ->assertOk();

        $this->assertDatabaseMissing('users', ['id' => $user->id]);
        $this->assertDatabaseMissing('groups', ['id' => $group->id]);
        $this->assertDatabaseMissing('expenses', ['id' => $expense->id]);
    }
}
