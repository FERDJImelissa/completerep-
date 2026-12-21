<?php

namespace Tests\Feature\Finance;

use App\Models\Group;
use App\Models\GroupMember;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ExchangeRateTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
    }

    public function test_unauthenticated_user_cannot_fetch_exchange_rates(): void
    {
        $this->getJson('/api/exchange-rates?currency=EUR')
            ->assertUnauthorized();
    }

    public function test_dzd_returns_fixed_rate_without_external_http_call(): void
    {
        Http::fake();
        $user = User::factory()->create();

        $this->actingAs($user)
            ->getJson('/api/exchange-rates?currency=DZD')
            ->assertOk()
            ->assertJsonPath('data.base', 'DZD')
            ->assertJsonPath('data.target', 'DZD')
            ->assertJsonPath('data.rate', '1.000000')
            ->assertJsonPath('data.source', 'fixed');

        Http::assertNothingSent();
    }

    public function test_eur_and_usd_rates_are_fetched_and_cached(): void
    {
        Http::fake([
            'https://open.er-api.com/v6/latest/EUR' => Http::response([
                'result' => 'success',
                'time_last_update_utc' => 'Mon, 21 Dec 2026 00:02:31 +0000',
                'rates' => ['DZD' => 149.998601],
            ], 200),
            'https://open.er-api.com/v6/latest/USD' => Http::response([
                'result' => 'success',
                'time_last_update_utc' => 'Mon, 21 Dec 2026 00:02:31 +0000',
                'rates' => ['DZD' => 140.296736],
            ], 200),
        ]);

        $user = User::factory()->create();

        $this->actingAs($user)
            ->getJson('/api/exchange-rates?currency=EUR')
            ->assertOk()
            ->assertJsonPath('data.base', 'EUR')
            ->assertJsonPath('data.target', 'DZD')
            ->assertJsonPath('data.rate', '149.998601')
            ->assertJsonPath('data.updated_at', 'Mon, 21 Dec 2026 00:02:31 +0000');

        // Second EUR call should hit cache without another HTTP request
        $this->actingAs($user)
            ->getJson('/api/exchange-rates?currency=EUR')
            ->assertOk()
            ->assertJsonPath('data.rate', '149.998601');

        $this->actingAs($user)
            ->getJson('/api/exchange-rates?currency=USD')
            ->assertOk()
            ->assertJsonPath('data.base', 'USD')
            ->assertJsonPath('data.rate', '140.296736');

        Http::assertSentCount(2);
    }

    public function test_unsupported_currency_is_rejected(): void
    {
        Http::fake();
        $user = User::factory()->create();

        $this->actingAs($user)
            ->getJson('/api/exchange-rates?currency=GBP')
            ->assertStatus(422)
            ->assertJsonValidationErrors(['currency']);

        Http::assertNothingSent();
    }

    public function test_external_api_error_and_timeout_return_503_without_fake_rate(): void
    {
        $user = User::factory()->create();

        // API HTTP error
        Http::fake([
            'https://open.er-api.com/v6/latest/EUR' => Http::response(['error' => 'down'], 500),
            'https://open.er-api.com/v6/latest/USD' => fn () => throw new ConnectionException('Timeout'),
        ]);

        $this->actingAs($user)
            ->getJson('/api/exchange-rates?currency=EUR')
            ->assertStatus(503);

        $this->actingAs($user)
            ->getJson('/api/exchange-rates?currency=USD')
            ->assertStatus(503);
    }

    public function test_stale_cached_rate_is_used_when_api_fails_after_previous_success(): void
    {
        $user = User::factory()->create();

        // First call succeeds and populates both fresh and stale cache
        Http::fake([
            'https://open.er-api.com/v6/latest/EUR' => Http::response([
                'result' => 'success',
                'time_last_update_utc' => 'Mon, 21 Dec 2026 00:02:31 +0000',
                'rates' => ['DZD' => 149.998601],
            ], 200),
        ]);

        $this->actingAs($user)
            ->getJson('/api/exchange-rates?currency=EUR')
            ->assertOk()
            ->assertJsonPath('data.stale', false)
            ->assertJsonPath('data.rate', '149.998601');

        // Expire only the short-lived fresh cache, keeping the stale cache intact
        Cache::forget('exchange_rate:EUR:DZD');

        // Subsequent external call times out -> fallback to stale cached rate
        Http::fake([
            'https://open.er-api.com/v6/latest/EUR' => fn () => throw new ConnectionException('cURL error 28: Operation timed out'),
        ]);

        $this->actingAs($user)
            ->getJson('/api/exchange-rates?currency=EUR')
            ->assertOk()
            ->assertJsonPath('data.stale', true)
            ->assertJsonPath('data.rate', '149.998601')
            ->assertJsonPath('data.updated_at', 'Mon, 21 Dec 2026 00:02:31 +0000');
    }

    public function test_old_expenses_preserve_their_stored_exchange_rate(): void
    {
        $user = User::factory()->create();
        $group = Group::create([
            'name' => 'Voyage',
            'category' => 'Voyage',
            'currency' => 'EUR',
            'created_by' => $user->id,
        ]);
        GroupMember::create([
            'group_id' => $group->id,
            'user_id' => $user->id,
            'role' => GroupMember::ROLE_ADMIN,
            'joined_at' => now(),
        ]);

        // Old expense recorded at rate 145.00
        $created = $this->actingAs($user)->postJson("/api/groups/{$group->id}/expenses", [
            'title' => 'Hôtel',
            'category' => 'Logement',
            'amount' => '100.00',
            'currency' => 'EUR',
            'exchange_rate' => '145.00',
            'split_type' => 'equal',
            'expense_date' => '2026-12-10',
            'payers' => [['user_id' => $user->id, 'amount_paid' => '100.00']],
            'participant_ids' => [$user->id],
        ])->assertCreated();

        $expenseId = $created->json('data.id');

        // External rate changes to 152.00 later
        Http::fake([
            'https://open.er-api.com/v6/latest/EUR' => Http::response([
                'result' => 'success',
                'rates' => ['DZD' => 152.00],
            ], 200),
        ]);

        $this->actingAs($user)->getJson('/api/exchange-rates?currency=EUR')->assertOk();

        // Old expense still has its original rate 145.000000 and 14500.00 DZD
        $this->actingAs($user)
            ->getJson("/api/groups/{$group->id}/expenses/{$expenseId}")
            ->assertOk()
            ->assertJsonPath('data.exchange_rate', '145.000000')
            ->assertJsonPath('data.amount_dzd', '14500.00');
    }
}
