<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class RoleAndAuditTest extends TestCase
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

    private function defineOwnerRoute(): void
    {
        Route::middleware(['auth:sanctum', 'role:owner'])
            ->get('/api/test/owner-only', fn () => response()->noContent());
    }

    public function test_non_owner_gets_403_on_role_owner_route(): void
    {
        $this->defineOwnerRoute();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/login', [
                'email' => 'elena@frontend.local',
                'password' => 'password',
            ])
            ->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/test/owner-only')
            ->assertForbidden();
    }

    public function test_owner_passes_role_owner_route(): void
    {
        $this->defineOwnerRoute();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/login', [
                'email' => 'ivan@admin.local',
                'password' => 'password',
            ])
            ->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/test/owner-only')
            ->assertNoContent();
    }

    public function test_successful_login_is_audited(): void
    {
        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/login', [
                'email' => 'petar@backend.local',
                'password' => 'password',
            ])
            ->assertOk();

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'login',
            'user_id' => User::where('email', 'petar@backend.local')->value('id'),
            'ip' => '127.0.0.1',
        ]);
    }

    public function test_failed_login_is_audited(): void
    {
        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/login', [
                'email' => 'ivan@admin.local',
                'password' => 'wrong-password',
            ])
            ->assertStatus(401);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'login_failed',
            'user_id' => User::where('email', 'ivan@admin.local')->value('id'),
        ]);
    }

    public function test_deactivated_login_attempt_is_audited(): void
    {
        User::where('email', 'elena@frontend.local')->update(['is_active' => false]);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/login', [
                'email' => 'elena@frontend.local',
                'password' => 'password',
            ])
            ->assertStatus(403);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'login_failed',
            'user_id' => User::where('email', 'elena@frontend.local')->value('id'),
        ]);
    }

    public function test_logout_is_audited(): void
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

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'logout',
            'user_id' => User::where('email', 'petar@backend.local')->value('id'),
        ]);
    }
}