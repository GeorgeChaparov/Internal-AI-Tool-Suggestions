<?php

namespace Tests\Feature;

use App\Mail\TwoFactorCode;
use App\Models\AuditLog;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class UserManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed();

        Mail::fake();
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

    private function userByEmail(string $email): User
    {
        return User::where('email', $email)->sole();
    }

    private function loginAs(string $email, string $password = 'password'): TestResponse
    {
        // A previous auth:sanctum request sets the default guard to the sanctum
        // RequestGuard (Authenticate middleware calls shouldUse). Reset to the web
        // guard so Auth::attempt works on the shared test app instance.
        $this->app['auth']->forgetGuards();
        $this->app['auth']->shouldUse('web');

        return $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/login', ['email' => $email, 'password' => $password]);
    }

    private function loginAsOwner(): TestResponse
    {
        return $this->loginAs('ivan@admin.local')->assertOk();
    }

    private function enableEmailTwoFactor(User $user): void
    {
        $user->update(['two_factor_method' => 'email']);
    }

    private function lastEmailCode(): string
    {
        return Mail::sent(TwoFactorCode::class)->last()->code;
    }

    public function test_guest_cannot_access_admin_user_endpoints(): void
    {
        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/admin/users')
            ->assertStatus(401);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/admin/users', [])
            ->assertStatus(401);

        $user = $this->userByEmail('petar@backend.local');

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/admin/users/{$user->id}", [])
            ->assertStatus(401);

        $this->withHeaders($this->statefulHeaders())
            ->postJson("/api/admin/users/{$user->id}/reset-2fa")
            ->assertStatus(401);
    }

    public function test_non_owner_cannot_access_admin_user_endpoints(): void
    {
        $this->loginAs('elena@frontend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/admin/users')
            ->assertStatus(403);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/admin/users', [
                'name' => 'Нова Секретарка',
                'email' => 'secretary@frontend.local',
                'role' => 'frontend',
                'password' => 'password123',
            ])
            ->assertStatus(403);

        $target = $this->userByEmail('petar@backend.local');

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/admin/users/{$target->id}", ['name' => 'Хакнато'])
            ->assertStatus(403);

        $this->withHeaders($this->statefulHeaders())
            ->postJson("/api/admin/users/{$target->id}/reset-2fa")
            ->assertStatus(403);

        $this->assertTrue($target->fresh()->is_active);
    }

    public function test_owner_can_list_users(): void
    {
        $this->loginAsOwner();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/admin/users')
            ->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonStructure([
                'data' => [
                    ['id', 'name', 'email', 'role', 'two_factor_method', 'is_active', 'created_at'],
                ],
                'links',
                'meta',
            ]);
    }

    public function test_user_list_can_be_filtered_by_search(): void
    {
        $this->loginAsOwner();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/admin/users?search=elena@frontend.local')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.email', 'elena@frontend.local');

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/admin/users?search=ivan@admin.local')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.email', 'ivan@admin.local');
    }

    public function test_user_list_can_be_filtered_by_role(): void
    {
        $this->loginAsOwner();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/admin/users?role=frontend')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.email', 'elena@frontend.local');

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/admin/users?role=owner')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.email', 'ivan@admin.local');
    }

    public function test_owner_can_create_user_and_new_user_can_log_in(): void
    {
        $owner = $this->userByEmail('ivan@admin.local');
        $this->loginAsOwner();

        $response = $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/admin/users', [
                'name' => 'Мария Димова',
                'email' => 'mariya@qa.local',
                'role' => 'qa',
                'password' => 'password123',
            ])
            ->assertCreated()
            ->assertJsonPath('data.name', 'Мария Димова')
            ->assertJsonPath('data.email', 'mariya@qa.local')
            ->assertJsonPath('data.role', 'qa')
            ->assertJsonPath('data.is_active', true);

        $created = $response->json('data.id');
        $this->assertDatabaseHas('users', [
            'id' => $created,
            'email' => 'mariya@qa.local',
            'is_active' => true,
        ]);

        $audit = AuditLog::where('action', 'user_created')
            ->where('user_id', $owner->id)
            ->sole();
        $this->assertSame($created, $audit->subject_id);
        $this->assertSame('qa', $audit->changes['role']);

        $this->loginAs('mariya@qa.local', 'password123')
            ->assertOk()
            ->assertJsonPath('data.email', 'mariya@qa.local')
            ->assertJsonPath('data.role', 'qa');
    }

    public function test_create_user_validation(): void
    {
        $this->loginAsOwner();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/admin/users', [
                'name' => 'Кратка',
                'email' => 'short@qa.local',
                'role' => 'qa',
                'password' => 'short',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('password');

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/admin/users', [
                'name' => 'Дубликат',
                'email' => 'elena@frontend.local',
                'role' => 'frontend',
                'password' => 'password123',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('email');

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/admin/users', [
                'name' => 'Несъществуваща Роля',
                'email' => 'ghost@qa.local',
                'role' => 'nonexistent-role',
                'password' => 'password123',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('role');

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/admin/users', [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name', 'email', 'role', 'password']);
    }

    public function test_create_user_ignores_is_active_input(): void
    {
        $this->loginAsOwner();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/admin/users', [
                'name' => 'Скрит Директор',
                'email' => 'hidden@qa.local',
                'role' => 'qa',
                'password' => 'password123',
                'is_active' => false,
                'role_id' => 99,
            ])
            ->assertCreated()
            ->assertJsonPath('data.is_active', true);

        $user = $this->userByEmail('hidden@qa.local');
        $this->assertTrue($user->is_active);
        $this->assertSame(Role::where('name', 'qa')->sole()->id, $user->role_id);
    }

    public function test_owner_can_update_user(): void
    {
        $owner = $this->userByEmail('ivan@admin.local');
        $target = $this->userByEmail('petar@backend.local');

        $this->loginAsOwner();

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/admin/users/{$target->id}", [
                'name' => 'Петър Иновативен',
                'email' => 'petar.new@backend.local',
                'role' => 'backend',
            ])
            ->assertOk()
            ->assertJsonPath('data.name', 'Петър Иновативен')
            ->assertJsonPath('data.email', 'petar.new@backend.local');

        $fresh = $target->fresh();
        $this->assertSame('Петър Иновативен', $fresh->name);
        $this->assertSame('petar.new@backend.local', $fresh->email);

        $audit = AuditLog::where('action', 'user_updated')
            ->where('user_id', $owner->id)
            ->where('subject_id', $target->id)
            ->sole();
        $this->assertSame('Петър Иновативен', $audit->changes['name']);
        $this->assertSame('petar.new@backend.local', $audit->changes['email']);
        $this->assertArrayNotHasKey('password', $audit->changes);
    }

    public function test_update_user_password_allows_login_with_new_password(): void
    {
        $target = $this->userByEmail('elena@frontend.local');

        $this->loginAsOwner();

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/admin/users/{$target->id}", ['password' => 'newpassword456'])
            ->assertOk();

        $this->loginAs('elena@frontend.local', 'newpassword456')->assertOk();
        $this->loginAs('elena@frontend.local', 'password')->assertStatus(401);
    }

    public function test_update_email_must_be_unique_but_can_keep_own_email(): void
    {
        $elena = $this->userByEmail('elena@frontend.local');

        $this->loginAsOwner();

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/admin/users/{$elena->id}", ['email' => 'ivan@admin.local'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('email');

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/admin/users/{$elena->id}", ['email' => 'elena@frontend.local'])
            ->assertOk();
    }

    public function test_owner_can_deactivate_and_reactivate_user(): void
    {
        $target = $this->userByEmail('elena@frontend.local');

        $this->loginAsOwner();

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/admin/users/{$target->id}", ['is_active' => false])
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        $this->assertFalse($target->fresh()->is_active);

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/admin/users/{$target->id}", ['is_active' => true])
            ->assertOk()
            ->assertJsonPath('data.is_active', true);

        $this->assertTrue($target->fresh()->is_active);

        $this->assertSame(2, AuditLog::where('action', 'user_updated')->where('subject_id', $target->id)->count());
    }

    public function test_deactivated_user_open_session_gets_401(): void
    {
        $target = $this->userByEmail('elena@frontend.local');

        $this->loginAs('elena@frontend.local')->assertOk();

        User::where('email', 'elena@frontend.local')->update(['is_active' => false]);

        $this->app['auth']->forgetGuards();

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/user')
            ->assertStatus(401)
            ->assertJsonPath('message', 'Your account is deactivated.');

        $this->assertTrue($target->fresh()->is_active === false);
    }

    public function test_deactivated_user_cannot_log_in(): void
    {
        User::where('email', 'elena@frontend.local')->update(['is_active' => false]);

        $this->loginAs('elena@frontend.local')
            ->assertStatus(403)
            ->assertJsonPath('message', 'Your account is deactivated.');
    }

    public function test_last_active_owner_cannot_be_deactivated_or_demoted(): void
    {
        $owner = $this->userByEmail('ivan@admin.local');

        $this->loginAsOwner();

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/admin/users/{$owner->id}", ['is_active' => false])
            ->assertStatus(422)
            ->assertJsonPath('message', 'The last active owner cannot be deactivated or demoted.');

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/admin/users/{$owner->id}", ['role' => 'backend'])
            ->assertStatus(422);

        $this->assertTrue($owner->fresh()->is_active);
        $this->assertSame('owner', $owner->fresh()->role->name);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/admin/users', [
                'name' => 'Втори Собственик',
                'email' => 'second.owner@admin.local',
                'role' => 'owner',
                'password' => 'password123',
            ])
            ->assertCreated();

        $this->withHeaders($this->statefulHeaders())
            ->patchJson("/api/admin/users/{$owner->id}", ['is_active' => false])
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        $this->assertFalse($owner->fresh()->is_active);
    }

    public function test_owner_can_reset_user_two_factor(): void
    {
        $owner = $this->userByEmail('ivan@admin.local');
        $target = $this->userByEmail('elena@frontend.local');
        $this->enableEmailTwoFactor($target);

        $this->loginAsOwner();

        $this->withHeaders($this->statefulHeaders())
            ->postJson("/api/admin/users/{$target->id}/reset-2fa")
            ->assertOk()
            ->assertJsonPath('message', 'Two-factor authentication has been reset.');

        $fresh = $target->fresh();
        $this->assertNull($fresh->two_factor_method);
        $this->assertNull($fresh->two_factor_secret);
        $this->assertNull($fresh->two_factor_recovery_codes);

        $audit = AuditLog::where('action', 'user_2fa_reset')
            ->where('user_id', $owner->id)
            ->where('subject_id', $target->id)
            ->sole();
        $this->assertNotNull($audit);

        $this->loginAs('elena@frontend.local')->assertOk();
    }

    public function test_two_factor_verify_rejects_deactivated_pending_user(): void
    {
        $target = $this->userByEmail('elena@frontend.local');
        $this->enableEmailTwoFactor($target);

        $this->loginAs('elena@frontend.local')->assertStatus(403);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/resend')
            ->assertOk();

        User::where('email', 'elena@frontend.local')->update(['is_active' => false]);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/verify', ['code' => $this->lastEmailCode()])
            ->assertStatus(403)
            ->assertJsonPath('message', 'Your account is deactivated.');

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/verify', ['code' => '123456'])
            ->assertStatus(401);

        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $target->id,
            'action' => 'login_failed',
        ]);
    }
}