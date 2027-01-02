<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class TwoFactorRequiredTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed();

        Mail::fake();
    }

    public function test_required_login_without_two_factor_is_rejected_with_error_code(): void
    {
        config(['two_factor.required' => true]);

        $this->loginAs('petar@backend.local')
            ->assertStatus(403)
            ->assertJsonPath('two_factor_required', true)
            ->assertJsonPath('two_factor_method', null);
    }

    public function test_required_user_without_two_factor_cannot_reach_protected_routes(): void
    {
        config(['two_factor.required' => true]);

        $this->loginAs('petar@backend.local')->assertStatus(403);

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tools')
            ->assertStatus(403)
            ->assertJsonPath('two_factor_required', true);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/tools', ['name' => 'Sneaky Tool'])
            ->assertStatus(403)
            ->assertJsonPath('two_factor_required', true);
    }

    public function test_required_user_without_two_factor_can_still_set_up_two_factor(): void
    {
        config(['two_factor.required' => true]);

        $user = $this->userByEmail('petar@backend.local');

        $this->loginAs('petar@backend.local')->assertStatus(403);

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/user')
            ->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/setup/email')
            ->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/confirm', ['code' => $this->lastEmailCode()])
            ->assertOk();

        $this->assertSame('email', $user->fresh()->two_factor_method);

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tools')
            ->assertOk();
    }

    public function test_required_user_can_log_out(): void
    {
        config(['two_factor.required' => true]);

        $this->loginAs('petar@backend.local')->assertStatus(403);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/logout')
            ->assertNoContent();

        // Reset to the web guard so the stale sanctum RequestGuard from the
        // previous request does not keep reporting the logged-out user.
        $this->app['auth']->forgetGuards();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/user')
            ->assertStatus(401);
    }

    public function test_required_login_with_two_factor_still_uses_challenge_flow(): void
    {
        config(['two_factor.required' => true]);

        $this->enableEmail($this->userByEmail('elena@frontend.local'));

        $this->loginAs('elena@frontend.local')
            ->assertStatus(403)
            ->assertJsonPath('two_factor_required', true)
            ->assertJsonPath('two_factor_method', 'email');

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/user')
            ->assertStatus(401);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/resend')
            ->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/verify', ['code' => $this->lastEmailCode()])
            ->assertOk()
            ->assertJsonPath('data.email', 'elena@frontend.local');

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tools')
            ->assertOk();
    }

    public function test_not_required_login_without_two_factor_completes_normally(): void
    {
        config(['two_factor.required' => false]);

        $this->loginAs('petar@backend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/tools')
            ->assertOk();
    }
}