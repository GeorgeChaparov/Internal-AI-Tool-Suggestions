<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\TwoFactor\DisableTwoFactorRequest;
use App\Http\Requests\TwoFactor\SetupTwoFactorRequest;
use App\Http\Requests\TwoFactor\VerifyTwoFactorCodeRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\TwoFactorService;
use Illuminate\Http\Request;

class TwoFactorController extends Controller
{
    public function __construct(
        private readonly TwoFactorService $twoFactor,
        private readonly AuditLogger $auditLogger,
    ) {
    }

    public function setup(SetupTwoFactorRequest $request, string $method)
    {
        $user = $request->user();

        if ($method === 'totp') {
            $secret = $this->twoFactor->generateTotpSecret();
            $request->session()->put(TwoFactorService::SETUP_SECRET_KEY, $secret);

            $this->auditLogger->log('2fa_setup', $user, changes: ['method' => 'totp'], ip: $request->ip());

            return response()->json(['data' => [
                'secret' => $secret,
                'otpauth_url' => $this->twoFactor->totpUrl($user, $secret),
            ]]);
        }

        $this->twoFactor->sendEmailCode($user);

        $this->auditLogger->log('2fa_setup', $user, changes: ['method' => 'email'], ip: $request->ip());

        return response()->json(['data' => [
            'message' => 'Verification code sent to your email.',
        ]]);
    }

    public function confirm(VerifyTwoFactorCodeRequest $request)
    {
        $user = $request->user();
        $code = $request->validated('code');
        $secret = $request->session()->get(TwoFactorService::SETUP_SECRET_KEY);

        if (is_string($secret)) {
            if (! $this->twoFactor->verifyTotp($user, $secret, $code)) {
                return response()->json(['message' => 'Invalid code.'], 422);
            }

            $recovery = $this->twoFactor->generateRecoveryCodes();

            $user->two_factor_method = 'totp';
            $user->two_factor_secret = $secret;
            $user->two_factor_recovery_codes = $recovery['hashes'];
            $user->save();

            $request->session()->forget(TwoFactorService::SETUP_SECRET_KEY);
            $this->twoFactor->forgetEmailCode($user);

            $this->auditLogger->log('2fa_confirmed', $user, changes: ['method' => 'totp'], ip: $request->ip());

            return response()->json(['data' => [
                'recovery_codes' => $recovery['plain'],
            ]]);
        }

        if ($this->twoFactor->verifyEmailCode($user, $code)) {
            $user->two_factor_method = 'email';
            $user->two_factor_secret = null;
            $user->two_factor_recovery_codes = null;
            $user->save();

            $this->auditLogger->log('2fa_confirmed', $user, changes: ['method' => 'email'], ip: $request->ip());

            return response()->json(['data' => [
                'message' => 'Two-factor authentication enabled.',
            ]]);
        }

        return response()->json(['message' => 'Invalid code.'], 422);
    }

    public function verify(VerifyTwoFactorCodeRequest $request)
    {
        $user = $this->pendingUser($request);

        if (! $user) {
            return response()->json(['message' => 'No pending login.'], 401);
        }

        if (! $user->is_active) {
            $request->session()->forget([TwoFactorService::PENDING_USER_KEY, TwoFactorService::PENDING_ATTEMPTS_KEY]);
            $this->twoFactor->forgetEmailCode($user);

            $this->auditLogger->log('login_failed', $user, ip: $request->ip());

            return response()->json(['message' => 'Your account is deactivated.'], 403);
        }

        if ($this->twoFactor->verifyChallengeCode($user, $request->validated('code'))) {
            auth('web')->login($user);

            $request->session()->regenerate();
            $request->session()->forget([TwoFactorService::PENDING_USER_KEY, TwoFactorService::PENDING_ATTEMPTS_KEY]);

            $this->auditLogger->log('2fa_login', $user, ip: $request->ip());

            return new UserResource($user->load('role'));
        }

        $attempts = (int) $request->session()->get(TwoFactorService::PENDING_ATTEMPTS_KEY, 0) + 1;
        $request->session()->put(TwoFactorService::PENDING_ATTEMPTS_KEY, $attempts);

        $this->auditLogger->log('2fa_login_failed', $user, ip: $request->ip());

        if ($attempts >= TwoFactorService::MAX_CHALLENGE_ATTEMPTS) {
            $request->session()->forget([TwoFactorService::PENDING_USER_KEY, TwoFactorService::PENDING_ATTEMPTS_KEY]);
            $this->twoFactor->forgetEmailCode($user);

            return response()->json(['message' => 'Too many attempts. Please log in again.'], 422);
        }

        return response()->json(['message' => 'Invalid code.'], 422);
    }

    public function resend(Request $request)
    {
        $user = $this->pendingUser($request);

        if (! $user) {
            return response()->json(['message' => 'No pending login.'], 401);
        }

        if ($user->two_factor_method !== 'email') {
            return response()->json(['message' => 'Resending codes is not available.'], 422);
        }

        $this->twoFactor->sendEmailCode($user);

        return response()->json(['data' => [
            'message' => 'Verification code sent to your email.',
        ]]);
    }

    public function disable(DisableTwoFactorRequest $request)
    {
        $user = $request->user();

        if ($user->two_factor_method === null) {
            return response()->json(['message' => 'Two-factor authentication is not enabled.'], 422);
        }

        $user->two_factor_method = null;
        $user->two_factor_secret = null;
        $user->two_factor_recovery_codes = null;
        $user->save();

        $this->twoFactor->forgetEmailCode($user);

        $this->auditLogger->log('2fa_disabled', $user, ip: $request->ip());

        return response()->noContent();
    }

    private function pendingUser(Request $request): ?User
    {
        $id = $request->session()->get(TwoFactorService::PENDING_USER_KEY);

        return $id === null ? null : User::find($id);
    }
}