<?php

namespace Tests\Feature\Profile;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ProfileTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_user_cannot_access_profile_endpoints(): void
    {
        $this->getJson('/api/profile')->assertUnauthorized();
        $this->putJson('/api/profile', [])->assertUnauthorized();
        $this->postJson('/api/profile/change-password', [])->assertUnauthorized();
    }

    public function test_user_can_view_and_update_profile(): void
    {
        $user = User::factory()->create([
            'first_name' => 'Melissa',
            'last_name' => 'Ferdji',
            'name' => 'Melissa Ferdji',
            'email' => 'melissa@estin.dz',
        ]);

        $this->actingAs($user)
            ->getJson('/api/profile')
            ->assertOk()
            ->assertJsonPath('data.first_name', 'Melissa')
            ->assertJsonPath('data.last_name', 'Ferdji')
            ->assertJsonPath('data.email', 'melissa@estin.dz');

        $this->actingAs($user)
            ->putJson('/api/profile', [
                'first_name' => 'Melissa',
                'last_name' => 'Benali',
                'email' => 'melissa.benali@estin.dz',
            ])
            ->assertOk()
            ->assertJsonPath('data.last_name', 'Benali')
            ->assertJsonPath('data.name', 'Melissa Benali')
            ->assertJsonPath('data.email', 'melissa.benali@estin.dz');

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'first_name' => 'Melissa',
            'last_name' => 'Benali',
            'name' => 'Melissa Benali',
            'email' => 'melissa.benali@estin.dz',
        ]);
    }

    public function test_profile_update_allows_same_email_and_rejects_duplicate_email(): void
    {
        $user = User::factory()->create([
            'first_name' => 'Amine',
            'last_name' => 'Khelifi',
            'email' => 'amine@estin.dz',
        ]);

        User::factory()->create([
            'email' => 'existing@estin.dz',
        ]);

        // Keeping own email succeeds
        $this->actingAs($user)
            ->putJson('/api/profile', [
                'first_name' => 'Amine',
                'last_name' => 'Khelifi',
                'email' => 'amine@estin.dz',
            ])
            ->assertOk();

        // Using another user's email fails with 422
        $this->actingAs($user)
            ->putJson('/api/profile', [
                'first_name' => 'Amine',
                'last_name' => 'Khelifi',
                'email' => 'existing@estin.dz',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    public function test_user_can_change_password_and_wrong_current_password_is_rejected(): void
    {
        $user = User::factory()->create([
            'email' => 'sarah@estin.dz',
            'password' => Hash::make('OldPass123'),
        ]);

        // Wrong current password
        $this->actingAs($user)
            ->postJson('/api/profile/change-password', [
                'current_password' => 'WrongPass123',
                'password' => 'NewPass123',
                'password_confirmation' => 'NewPass123',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['current_password']);

        // Mismatched confirmation
        $this->actingAs($user)
            ->postJson('/api/profile/change-password', [
                'current_password' => 'OldPass123',
                'password' => 'NewPass123',
                'password_confirmation' => 'Different123',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['password']);

        // Valid password change
        $this->actingAs($user)
            ->postJson('/api/profile/change-password', [
                'current_password' => 'OldPass123',
                'password' => 'NewPass123',
                'password_confirmation' => 'NewPass123',
            ])
            ->assertOk();

        $this->assertTrue(Hash::check('NewPass123', $user->fresh()->password));
    }
}
