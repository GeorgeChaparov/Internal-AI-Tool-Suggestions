<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed();
    }

    /**
     * @return array<string, string>
     */
    private function statefulHeaders(): array
    {
        return [
            'Accept' => 'application/json',
            'Referer' => 'http://localhost',
        ];
    }

    public function test_user_can_log_in_and_get_current_user(): void
    {
        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/login', [
                'email' => 'ivan@admin.local',
                'password' => 'password',
            ])
            ->assertOk()
            ->assertJsonPath('data.email', 'ivan@admin.local')
            ->assertJsonPath('data.role', 'owner');

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/user')
            ->assertOk()
            ->assertJsonPath('data.email', 'ivan@admin.local')
            ->assertJsonPath('data.role', 'owner');
    }

    public function test_login_with_wrong_password_returns_401(): void
    {
        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/login', [
                'email' => 'ivan@admin.local',
                'password' => 'wrong-password',
            ])
            ->assertStatus(401);
    }

    public function test_login_requires_email_and_password(): void
    {
        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/login', [])
            ->assertStatus(422);
    }

    public function test_deactivated_user_cannot_log_in(): void
    {
        User::where('email', 'elena@frontend.local')->update(['is_active' => false]);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/login', [
                'email' => 'elena@frontend.local',
                'password' => 'password',
            ])
            ->assertStatus(403);
    }

    public function test_logout_invalidates_the_session(): void
    {
        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/login', [
                'email' => 'petar@backend.local',
                'password' => 'password',
            ])
            ->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/logout')
            ->assertNoContent();

        $this->app['auth']->forgetGuards();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/user')
            ->assertStatus(401);
    }

    public function test_guest_cannot_get_current_user(): void
    {
        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/user')
            ->assertStatus(401);
    }

    public function test_login_is_rate_limited_to_five_per_minute(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->withHeaders($this->statefulHeaders())
                ->postJson('/api/login', [
                    'email' => 'ivan@admin.local',
                    'password' => 'wrong-password',
                ])
                ->assertStatus(401);
        }

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/login', [
                'email' => 'ivan@admin.local',
                'password' => 'wrong-password',
            ])
            ->assertStatus(429);
    }
}