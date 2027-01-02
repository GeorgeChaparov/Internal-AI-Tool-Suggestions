<?php

namespace Tests;

use App\Mail\TwoFactorCode;
use App\Models\User;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Testing\TestResponse;

abstract class TestCase extends BaseTestCase
{
    /**
     * @return array<string, string>
     */
    protected function statefulHeaders(): array
    {
        return [
            'Accept' => 'application/json',
            'Referer' => 'http://localhost',
        ];
    }

    protected function userByEmail(string $email): User
    {
        return User::where('email', $email)->sole();
    }

    protected function loginAs(string $email, string $password = 'password'): TestResponse
    {
        // A previous auth:sanctum request sets the default guard to the sanctum
        // RequestGuard (Authenticate middleware calls shouldUse). Reset to the web
        // guard so Auth::attempt works on the shared test app instance.
        $this->app['auth']->forgetGuards();
        $this->app['auth']->shouldUse('web');

        return $this->withHeaders($this->statefulHeaders())
            ->postJson('/api/login', ['email' => $email, 'password' => $password]);
    }

    protected function enableEmail(User $user): void
    {
        $user->update(['two_factor_method' => 'email']);
    }

    protected function lastEmailCode(): string
    {
        return Mail::sent(TwoFactorCode::class)->last()->code;
    }
}