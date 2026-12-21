<?php

namespace Tests\Feature\Groups;

use App\Models\GroupInvitation;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class GroupInvitationTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_user_cannot_join_group_by_code(): void
    {
        $this->postJson('/api/invitations/join', [
            'code' => 'COLOC-ABC123',
        ])->assertUnauthorized();
    }

    public function test_full_invitation_lifecycle_across_two_user_accounts(): void
    {
        $creator = User::factory()->create([
            'first_name' => 'Melissa',
            'last_name' => 'Ferdji',
            'name' => 'Melissa Ferdji',
            'email' => 'melissa@estin.dz',
            'password' => Hash::make('Password123'),
        ]);

        $friend = User::factory()->create([
            'first_name' => 'Amine',
            'last_name' => 'Benali',
            'name' => 'Amine Benali',
            'email' => 'amine@estin.dz',
            'password' => Hash::make('Password123'),
        ]);

        $outsider = User::factory()->create([
            'email' => 'outsider@estin.dz',
        ]);

        // 1. Creator creates group -> automatic COLOC-XXXXXX code generated & persisted
        $createResponse = $this->actingAs($creator)->postJson('/api/groups', [
            'name' => 'Colocation Hydra',
            'description' => 'Loyer et charges',
            'category' => 'Colocation',
            'currency' => 'DZD',
        ]);

        $createResponse->assertCreated();
        $groupId = $createResponse->json('data.id');
        $code = $createResponse->json('data.invitation_code');

        $this->assertNotNull($code);
        $this->assertMatchesRegularExpression('/^COLOC-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/', $code);

        // 2. Code persists on subsequent GET /api/groups/{id} (refresh) without regenerating
        $this->actingAs($creator)
            ->getJson("/api/groups/{$groupId}")
            ->assertOk()
            ->assertJsonPath('data.invitation_code', $code);

        // 3. Code persists after logout & re-login
        $this->postJson('/api/logout')->assertNoContent();
        $this->app['auth']->forgetGuards();

        $this->postJson('/api/login', [
            'email' => 'melissa@estin.dz',
            'password' => 'Password123',
        ])->assertOk();

        $this->getJson("/api/groups/{$groupId}")
            ->assertOk()
            ->assertJsonPath('data.invitation_code', $code);

        // Creator (already member) cannot rejoin with the code
        $this->actingAs($creator)
            ->postJson('/api/invitations/join', ['code' => $code])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Vous êtes déjà membre de ce groupe.');

        // Outsider cannot view group or its code
        $this->actingAs($outsider)
            ->getJson("/api/groups/{$groupId}")
            ->assertForbidden();

        // 4 & 5. Second user joins with the code (case-insensitive / trimmed)
        $joinResponse = $this->actingAs($friend)->postJson('/api/invitations/join', [
            'code' => '  '.strtolower($code).'  ',
        ]);

        $joinResponse->assertOk()
            ->assertJsonPath('message', 'Vous avez rejoint le groupe avec succès !')
            ->assertJsonPath('data.id', $groupId)
            ->assertJsonPath('data.membersCount', 2)
            ->assertJsonPath('data.current_user_role', 'member');

        // Verify persistence in MySQL/DB tables
        $this->assertDatabaseHas('group_members', [
            'group_id' => $groupId,
            'user_id' => $friend->id,
            'role' => 'member',
        ]);

        $this->assertDatabaseHas('group_invitations', [
            'group_id' => $groupId,
            'code' => $code,
            'status' => 'pending',
        ]);

        $this->assertDatabaseHas('activity_logs', [
            'group_id' => $groupId,
            'actor_id' => $friend->id,
            'action' => 'member.joined',
        ]);

        // 6. Second user sees themselves and the code in GET /api/groups/{id}
        $detailsResponse = $this->actingAs($friend)->getJson("/api/groups/{$groupId}");
        $detailsResponse->assertOk()
            ->assertJsonPath('data.membersCount', 2)
            ->assertJsonPath('data.invitation_code', $code)
            ->assertJsonPath('data.invitation_status', 'pending');

        $memberIds = collect($detailsResponse->json('data.members'))->pluck('id')->all();
        $this->assertContains($creator->id, $memberIds);
        $this->assertContains($friend->id, $memberIds);

        // 7. Second user cannot join again (already member)
        $this->actingAs($friend)
            ->postJson('/api/invitations/join', ['code' => $code])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Vous êtes déjà membre de ce groupe.');

        // 8. A third user CAN also join the same group using the same valid code
        $thirdJoin = $this->actingAs($outsider)->postJson('/api/invitations/join', [
            'code' => $code,
        ]);

        $thirdJoin->assertOk()
            ->assertJsonPath('data.membersCount', 3);

        $this->assertDatabaseHas('group_members', [
            'group_id' => $groupId,
            'user_id' => $outsider->id,
            'role' => 'member',
        ]);
    }

    public function test_invalid_or_expired_code_is_rejected(): void
    {
        $creator = User::factory()->create();
        $friend = User::factory()->create();

        // Non-existent code
        $this->actingAs($friend)
            ->postJson('/api/invitations/join', ['code' => 'COLOC-000000'])
            ->assertStatus(404)
            ->assertJsonPath('message', 'Ce code d\'invitation est invalide.');

        // Expired code
        $createResponse = $this->actingAs($creator)->postJson('/api/groups', [
            'name' => 'Voyage Oran',
            'category' => 'Voyage',
            'currency' => 'DZD',
        ])->assertCreated();

        $code = $createResponse->json('data.invitation_code');

        GroupInvitation::where('code', $code)->update([
            'expires_at' => now()->subMinute(),
        ]);

        $this->actingAs($friend)
            ->postJson('/api/invitations/join', ['code' => $code])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Ce code d\'invitation a expiré.');

        $this->assertDatabaseHas('group_invitations', [
            'code' => $code,
            'status' => 'expired',
        ]);
    }
}
