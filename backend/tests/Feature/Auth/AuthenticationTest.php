<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_csrf_cookie_endpoint_supports_spa_cors(): void
    {
        $response = $this->withHeaders([
            'Origin' => 'http://localhost:5173',
        ])->get('/sanctum/csrf-cookie');

        $response->assertStatus(204);
        $response->assertHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
        $response->assertHeader('Access-Control-Allow-Credentials', 'true');
        $response->assertCookie('XSRF-TOKEN');
    }

    public function test_user_can_register_and_fetch_authenticated_profile(): void
    {
        $response = $this->withHeaders([
            'Origin' => 'http://localhost:5173',
            'Referer' => 'http://localhost:5173/',
        ])->postJson('/api/register', [
            'first_name' => 'Melissa',
            'last_name' => 'Ferdji',
            'email' => 'melissa@estin.dz',
            'password' => 'Secret123',
            'password_confirmation' => 'Secret123',
            'accept_terms' => true,
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('user.first_name', 'Melissa')
            ->assertJsonPath('user.last_name', 'Ferdji')
            ->assertJsonPath('user.name', 'Melissa Ferdji')
            ->assertJsonPath('user.email', 'melissa@estin.dz');

        $this->assertDatabaseHas('users', [
            'email' => 'melissa@estin.dz',
            'first_name' => 'Melissa',
            'last_name' => 'Ferdji',
            'name' => 'Melissa Ferdji',
        ]);

        $this->getJson('/api/user')
            ->assertOk()
            ->assertJsonPath('email', 'melissa@estin.dz');
    }

    public function test_registration_validates_fields_required_by_frontend(): void
    {
        $response = $this->postJson('/api/register', [
            'first_name' => '',
            'last_name' => '',
            'email' => 'invalid-email',
            'password' => 'abcdefg',
            'password_confirmation' => 'different',
            'accept_terms' => false,
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors([
                'first_name',
                'last_name',
                'email',
                'password',
                'accept_terms',
            ]);
    }

    public function test_user_can_login_and_logout(): void
    {
        $user = User::factory()->create([
            'email' => 'amine@estin.dz',
            'password' => Hash::make('Password123'),
        ]);

        $loginResponse = $this->withHeaders([
            'Origin' => 'http://localhost:5173',
            'Referer' => 'http://localhost:5173/',
        ])->postJson('/api/login', [
            'email' => 'amine@estin.dz',
            'password' => 'Password123',
            'remember' => true,
        ]);

        $loginResponse->assertOk()
            ->assertJsonPath('user.id', $user->id);

        $this->getJson('/api/user')
            ->assertOk()
            ->assertJsonPath('email', 'amine@estin.dz');

        $this->withHeaders([
            'Origin' => 'http://localhost:5173',
            'Referer' => 'http://localhost:5173/',
        ])->postJson('/api/logout')
            ->assertNoContent();

        $this->app['auth']->forgetGuards();

        $this->getJson('/api/user')
            ->assertUnauthorized();
    }

    public function test_login_fails_with_invalid_credentials(): void
    {
        User::factory()->create([
            'email' => 'yacine@estin.dz',
            'password' => Hash::make('Password123'),
        ]);

        $this->postJson('/api/login', [
            'email' => 'yacine@estin.dz',
            'password' => 'WrongPass1',
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    public function test_user_can_request_and_reset_password(): void
    {
        Notification::fake();

        $user = User::factory()->create([
            'email' => 'sarah@estin.dz',
            'password' => Hash::make('OldPass123'),
        ]);

        $this->postJson('/api/forgot-password', [
            'email' => 'sarah@estin.dz',
        ])->assertOk();

        $resetToken = null;

        Notification::assertSentTo(
            $user,
            ResetPassword::class,
            function (ResetPassword $notification) use ($user, &$resetToken): bool {
                $resetToken = $notification->token;
                $url = $notification->toMail($user)->actionUrl;

                return str_starts_with(
                    $url,
                    'http://localhost:5173/reset-password/'.$resetToken.'?email='.urlencode($user->email)
                );
            }
        );

        $this->assertNotNull($resetToken);

        $this->postJson('/api/reset-password', [
            'token' => $resetToken,
            'email' => 'sarah@estin.dz',
            'password' => 'NewPass123',
            'password_confirmation' => 'NewPass123',
        ])->assertOk();

        $this->assertTrue(Hash::check('NewPass123', $user->fresh()->password));
    }
}
