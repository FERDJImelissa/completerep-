<?php

namespace Tests\Feature\Activity;

use App\Models\Group;
use App\Models\GroupMember;
use App\Models\User;
use App\Services\ExpenseService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GlobalActivityTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_user_cannot_access_global_activities(): void
    {
        $this->getJson('/api/activities')->assertUnauthorized();
    }

    public function test_user_only_sees_activities_from_their_groups_with_pagination_and_filters(): void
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

        $group2 = Group::create([
            'name' => 'Voyage Oran',
            'category' => 'Voyage',
            'currency' => 'DZD',
            'created_by' => $alice->id,
        ]);
        GroupMember::create(['group_id' => $group2->id, 'user_id' => $alice->id, 'role' => GroupMember::ROLE_ADMIN, 'joined_at' => now()]);

        $outsiderGroup = Group::create([
            'name' => 'Groupe Privé',
            'category' => 'Autre',
            'currency' => 'DZD',
            'created_by' => $outsider->id,
        ]);
        GroupMember::create(['group_id' => $outsiderGroup->id, 'user_id' => $outsider->id, 'role' => GroupMember::ROLE_ADMIN, 'joined_at' => now()]);

        $expenseService = app(ExpenseService::class);

        $expenseService->create($group1, $alice, [
            'title' => 'Courses 1',
            'category' => 'Courses',
            'amount' => '1000.00',
            'currency' => 'DZD',
            'split_type' => 'equal',
            'expense_date' => '2026-12-21',
            'payers' => [['user_id' => $alice->id, 'amount_paid' => '1000.00']],
            'participant_ids' => [$alice->id, $bob->id],
        ]);

        $expenseService->create($group2, $alice, [
            'title' => 'Billet Oran',
            'category' => 'Transport',
            'amount' => '2000.00',
            'currency' => 'DZD',
            'split_type' => 'equal',
            'expense_date' => '2026-12-21',
            'payers' => [['user_id' => $alice->id, 'amount_paid' => '2000.00']],
            'participant_ids' => [$alice->id],
        ]);

        $expenseService->create($outsiderGroup, $outsider, [
            'title' => 'Dépense Secrète',
            'category' => 'Autre',
            'amount' => '5000.00',
            'currency' => 'DZD',
            'split_type' => 'equal',
            'expense_date' => '2026-12-21',
            'payers' => [['user_id' => $outsider->id, 'amount_paid' => '5000.00']],
            'participant_ids' => [$outsider->id],
        ]);

        // Alice sees 2 activities (both from her groups), newest first, and never outsider's activity
        $page1 = $this->actingAs($alice)
            ->getJson('/api/activities?per_page=1&page=1')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('meta.last_page', 2)
            ->assertJsonPath('data.0.group.name', 'Voyage Oran')
            ->assertJsonPath('data.0.metadata.title', 'Billet Oran');

        $this->actingAs($alice)
            ->getJson('/api/activities?per_page=1&page=2')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.group.name', 'Coloc Alger')
            ->assertJsonPath('data.0.metadata.title', 'Courses 1');

        // Bob only belongs to group1 -> sees 1 activity
        $this->actingAs($bob)
            ->getJson('/api/activities?category=expenses')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.group_id', $group1->id);

        // Outsider only belongs to outsiderGroup -> sees 1 activity
        $this->actingAs($outsider)
            ->getJson('/api/activities')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.metadata.title', 'Dépense Secrète');
    }
}
