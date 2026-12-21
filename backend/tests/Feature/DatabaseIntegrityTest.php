<?php

namespace Tests\Feature;

use App\Models\Group;
use App\Models\OrphanArchive;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class DatabaseIntegrityTest extends TestCase
{
    use RefreshDatabase;

    public function test_transaction_rolls_back_on_exception(): void
    {
        $user = User::factory()->create();
        $initialCount = Group::count();

        try {
            DB::transaction(function () use ($user) {
                Group::create([
                    'name' => 'Rollback Group',
                    'category' => 'Colocation',
                    'currency' => 'DZD',
                    'created_by' => $user->id,
                ]);

                throw new \RuntimeException('Simulated transaction failure');
            });
            $this->fail('Expected RuntimeException was not thrown.');
        } catch (\RuntimeException $e) {
            $this->assertSame('Simulated transaction failure', $e->getMessage());
        }

        $this->assertSame($initialCount, Group::count());
        $this->assertDatabaseMissing('groups', ['name' => 'Rollback Group']);
    }

    public function test_foreign_keys_reject_invalid_group_and_restrict_user_deletion(): void
    {
        $user = User::factory()->create();
        $group = Group::create([
            'name' => 'FK Group',
            'category' => 'Colocation',
            'currency' => 'DZD',
            'created_by' => $user->id,
        ]);

        DB::table('group_members')->insert([
            'group_id' => $group->id,
            'user_id' => $user->id,
            'role' => 'admin',
            'joined_at' => now(),
        ]);

        // Inserting a membership for a non-existent group must fail FK check
        $this->expectException(QueryException::class);
        DB::table('group_members')->insert([
            'group_id' => 999999,
            'user_id' => $user->id,
            'role' => 'member',
            'joined_at' => now(),
        ]);
    }

    public function test_user_with_group_membership_cannot_be_deleted_directly_due_to_restrict_fk(): void
    {
        $user = User::factory()->create();
        $group = Group::create([
            'name' => 'Restrict Group',
            'category' => 'Colocation',
            'currency' => 'DZD',
            'created_by' => $user->id,
        ]);

        DB::table('group_members')->insert([
            'group_id' => $group->id,
            'user_id' => $user->id,
            'role' => 'admin',
            'joined_at' => now(),
        ]);

        $this->expectException(QueryException::class);
        DB::table('users')->where('id', $user->id)->delete();
    }

    public function test_group_with_unsettled_expense_cannot_be_deleted_via_api(): void
    {
        $admin = User::factory()->create();
        $member = User::factory()->create();

        $group = Group::create([
            'name' => 'Active Financial Group',
            'category' => 'Colocation',
            'currency' => 'DZD',
            'created_by' => $admin->id,
        ]);

        DB::table('group_members')->insert([
            ['group_id' => $group->id, 'user_id' => $admin->id, 'role' => 'admin', 'joined_at' => now()],
            ['group_id' => $group->id, 'user_id' => $member->id, 'role' => 'member', 'joined_at' => now()],
        ]);

        $this->actingAs($admin)->postJson("/api/groups/{$group->id}/expenses", [
            'title' => 'Courses',
            'amount' => '1000.00',
            'currency' => 'DZD',
            'category' => 'Courses',
            'expense_date' => now()->toDateString(),
            'split_type' => 'equal',
            'payers' => [
                ['user_id' => $admin->id, 'amount_paid' => '1000.00'],
            ],
            'participant_ids' => [$admin->id, $member->id],
        ])->assertCreated();

        $this->actingAs($admin)
            ->deleteJson("/api/groups/{$group->id}")
            ->assertStatus(422);

        $this->assertDatabaseHas('groups', ['id' => $group->id]);
    }

    public function test_orphan_archives_table_works_and_is_not_exposed_via_api(): void
    {
        $this->assertTrue(Schema::hasTable('orphan_archives'));

        $archive = OrphanArchive::create([
            'source_table' => 'expenses',
            'original_id' => 3,
            'group_id' => 9,
            'payload' => [
                'id' => 3,
                'group_id' => 9,
                'amount_dzd' => '2000.00',
            ],
            'archived_at' => now(),
        ]);

        $this->assertSame('2000.00', $archive->fresh()->payload['amount_dzd']);

        $user = User::factory()->create();
        $this->actingAs($user)
            ->getJson('/api/orphan-archives')
            ->assertNotFound();
    }
}
