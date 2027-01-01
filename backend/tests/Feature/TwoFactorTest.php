<?php

namespace Tests\Feature;

use App\Mail\TwoFactorCode;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Testing\TestResponse;
use PragmaRX\Google2FA\Google2FA;
use Tests\TestCase;

class TwoFactorTest extends TestCase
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

    private function enableEmail(User $user): void
    {
        $user->update(['two_factor_method' => 'email']);
    }

    private function enableTotp(User $user): string
    {
        $secret = (new Google2FA)->generateSecretKey();

        $user->update(['two_factor_method' => 'totp', 'two_factor_secret' => $secret]);

        return $secret;
    }

    private function lastEmailCode(): string
    {
        return Mail::sent(TwoFactorCode::class)->last()->code;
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

    private function completeEmailChallenge(string $email): void
    {
        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/resend')
            ->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/verify', ['code' => $this->lastEmailCode()])
            ->assertOk();
    }

    private function logout(): void
    {
        $this->withHeaders($this->statefulHeaders())->postJson('/api/logout')->assertNoContent();

        $this->app['auth']->forgetGuards();
    }

    public function test_login_with_email_two_factor_is_pending_and_user_is_not_authenticated(): void
    {
        $this->enableEmail($this->userByEmail('elena@frontend.local'));

        $this->loginAs('elena@frontend.local')
            ->assertStatus(403)
            ->assertJsonPath('two_factor_required', true)
            ->assertJsonPath('two_factor_method', 'email');

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/user')
            ->assertStatus(401);
    }

    public function test_email_two_factor_login_with_correct_code(): void
    {
        $user = $this->userByEmail('elena@frontend.local');
        $this->enableEmail($user);

        $this->loginAs('elena@frontend.local')->assertStatus(403);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/resend')
            ->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/verify', ['code' => $this->lastEmailCode()])
            ->assertOk()
            ->assertJsonPath('data.email', 'elena@frontend.local');

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/user')
            ->assertOk();

        $this->assertDatabaseHas('audit_logs', ['user_id' => $user->id, 'action' => '2fa_login']);
    }

    public function test_expired_email_code_fails(): void
    {
        $this->enableEmail($this->userByEmail('elena@frontend.local'));

        $this->loginAs('elena@frontend.local')->assertStatus(403);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/resend')
            ->assertOk();

        $code = $this->lastEmailCode();

        $this->travel(11)->minutes();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/verify', ['code' => $code])
            ->assertStatus(422);
    }

    public function test_email_code_is_single_use_and_resend_replaces_it(): void
    {
        $this->enableEmail($this->userByEmail('elena@frontend.local'));

        $this->loginAs('elena@frontend.local')->assertStatus(403);

        $this->withHeaders($this->statefulHeaders())->postJson('/api/2fa/resend')->assertOk();
        $first = $this->lastEmailCode();

        $this->withHeaders($this->statefulHeaders())->postJson('/api/2fa/resend')->assertOk();
        $second = $this->lastEmailCode();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/verify', ['code' => $first])
            ->assertStatus(422);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/verify', ['code' => $second])
            ->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/verify', ['code' => $second])
            ->assertStatus(401);
    }

    public function test_wrong_email_code_fails_and_five_attempts_restart_login(): void
    {
        $user = $this->userByEmail('elena@frontend.local');
        $this->enableEmail($user);

        $this->loginAs('elena@frontend.local')->assertStatus(403);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/resend')
            ->assertOk();

        $code = $this->lastEmailCode();
        $wrong = $code === '000000' ? '111111' : '000000';

        for ($i = 0; $i < 4; $i++) {
            $this->withHeaders($this->statefulHeaders())
                ->postJson('/api/2fa/verify', ['code' => $wrong])
                ->assertStatus(422);
        }

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/verify', ['code' => $wrong])
            ->assertStatus(422)
            ->assertJsonPath('message', 'Too many attempts. Please log in again.');

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/verify', ['code' => $wrong])
            ->assertStatus(401);

        $this->loginAs('elena@frontend.local')->assertStatus(403);

        $this->assertSame(5, AuditLog::where('user_id', $user->id)->where('action', '2fa_login_failed')->count());
    }

    public function test_resend_is_rate_limited_to_three_per_minute(): void
    {
        $this->enableEmail($this->userByEmail('elena@frontend.local'));

        $this->loginAs('elena@frontend.local')->assertStatus(403);

        for ($i = 0; $i < 3; $i++) {
            $this->withHeaders($this->statefulHeaders())
                ->postJson('/api/2fa/resend')
                ->assertOk();
        }

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/resend')
            ->assertStatus(429);
    }

    public function test_totp_user_cannot_resend(): void
    {
        $this->enableTotp($this->userByEmail('petar@backend.local'));

        $this->loginAs('petar@backend.local')->assertStatus(403);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/resend')
            ->assertStatus(422);
    }

    public function test_totp_setup_and_confirm_returns_recovery_codes(): void
    {
        $user = $this->userByEmail('ivan@admin.local');

        $this->loginAs('ivan@admin.local')->assertOk();

        $setup = $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/setup/totp')
            ->assertOk()
            ->assertJsonStructure(['data' => ['secret', 'otpauth_url']]);

        $secret = $setup->json('data.secret');
        $this->assertStringContainsString('otpauth://totp/', $setup->json('data.otpauth_url'));

        $codes = $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/confirm', ['code' => (new Google2FA)->getCurrentOtp($secret)])
            ->assertOk()
            ->assertJsonCount(8, 'data.recovery_codes')
            ->json('data.recovery_codes');

        $fresh = $user->fresh();
        $this->assertSame('totp', $fresh->two_factor_method);
        $this->assertSame($secret, $fresh->two_factor_secret);
        $this->assertCount(8, $fresh->two_factor_recovery_codes);
        $this->assertSame(hash('sha256', $codes[0]), $fresh->two_factor_recovery_codes[0]);

        $this->assertDatabaseHas('audit_logs', ['user_id' => $user->id, 'action' => '2fa_setup']);
        $this->assertDatabaseHas('audit_logs', ['user_id' => $user->id, 'action' => '2fa_confirmed']);
    }

    public function test_totp_login_with_correct_code(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();

        $secret = $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/setup/totp')
            ->json('data.secret');

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/confirm', ['code' => (new Google2FA)->getCurrentOtp($secret)])
            ->assertOk();

        $this->logout();

        $this->loginAs('ivan@admin.local')
            ->assertStatus(403)
            ->assertJsonPath('two_factor_required', true)
            ->assertJsonPath('two_factor_method', 'totp');

        // Laravel's travel() does not move Google2FA's native time(), so the
        // confirm step is still the current one. Generate the OTP for the next
        // step explicitly to exercise a fresh, non-replayed code.
        $nextStep = (int) (time() / 30) + 1;

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/verify', ['code' => (new Google2FA)->oathTotp($secret, $nextStep)])
            ->assertOk()
            ->assertJsonPath('data.email', 'ivan@admin.local');

        $this->withHeaders($this->statefulHeaders())
            ->getJson('/api/user')
            ->assertOk();
    }

    public function test_reused_totp_step_fails(): void
    {
        $secret = $this->enableTotp($this->userByEmail('petar@backend.local'));

        $this->loginAs('petar@backend.local')->assertStatus(403);

        $code = (new Google2FA)->getCurrentOtp($secret);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/verify', ['code' => $code])
            ->assertOk();

        $this->logout();

        $this->loginAs('petar@backend.local')->assertStatus(403);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/verify', ['code' => $code])
            ->assertStatus(422);
    }

    public function test_recovery_code_works_once(): void
    {
        $this->loginAs('ivan@admin.local')->assertOk();

        $secret = $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/setup/totp')
            ->json('data.secret');

        $codes = $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/confirm', ['code' => (new Google2FA)->getCurrentOtp($secret)])
            ->assertOk()
            ->json('data.recovery_codes');

        $this->logout();

        $this->loginAs('ivan@admin.local')->assertStatus(403);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/verify', ['code' => $codes[0]])
            ->assertOk();

        $this->logout();

        $this->loginAs('ivan@admin.local')->assertStatus(403);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/verify', ['code' => $codes[0]])
            ->assertStatus(422);
    }

    public function test_disable_requires_correct_password(): void
    {
        $user = $this->userByEmail('elena@frontend.local');
        $this->enableEmail($user);

        $this->loginAs('elena@frontend.local')->assertStatus(403);
        $this->completeEmailChallenge('elena@frontend.local');

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson('/api/2fa', [])
            ->assertStatus(422);

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson('/api/2fa', ['password' => 'wrong-password'])
            ->assertStatus(422);

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson('/api/2fa', ['password' => 'password'])
            ->assertNoContent();

        $this->assertNull($user->fresh()->two_factor_method);
        $this->assertDatabaseHas('audit_logs', ['user_id' => $user->id, 'action' => '2fa_disabled']);

        $this->loginAs('elena@frontend.local')->assertOk();
    }

    public function test_disable_when_not_enabled_returns_422(): void
    {
        $this->loginAs('petar@backend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson('/api/2fa', ['password' => 'password'])
            ->assertStatus(422);
    }

    public function test_changing_method_requires_password_when_2fa_is_enabled(): void
    {
        $this->enableEmail($this->userByEmail('elena@frontend.local'));

        $this->loginAs('elena@frontend.local')->assertStatus(403);
        $this->completeEmailChallenge('elena@frontend.local');

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/setup/totp', [])
            ->assertStatus(422);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/setup/totp', ['password' => 'wrong-password'])
            ->assertStatus(422);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/setup/totp', ['password' => 'password'])
            ->assertOk()
            ->assertJsonStructure(['data' => ['secret', 'otpauth_url']]);
    }

    public function test_guest_cannot_use_two_factor_endpoints(): void
    {
        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/setup/email')
            ->assertStatus(401);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/confirm', ['code' => '123456'])
            ->assertStatus(401);

        $this->withHeaders($this->statefulHeaders())
            ->deleteJson('/api/2fa', ['password' => 'password'])
            ->assertStatus(401);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/verify', ['code' => '123456'])
            ->assertStatus(401);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/resend')
            ->assertStatus(401);
    }

    public function test_setup_rejects_unknown_method(): void
    {
        $this->loginAs('petar@backend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/setup/sms')
            ->assertStatus(422);
    }

    public function test_confirm_without_setup_fails(): void
    {
        $this->loginAs('petar@backend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/confirm', ['code' => '123456'])
            ->assertStatus(422);
    }

    public function test_verify_and_resend_without_pending_login_fail(): void
    {
        $this->loginAs('petar@backend.local')->assertOk();

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/verify', ['code' => '123456'])
            ->assertStatus(401);

        $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/2fa/resend')
            ->assertStatus(401);
    }
}