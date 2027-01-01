<?php

namespace App\Services;

use App\Mail\TwoFactorCode;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use PragmaRX\Google2FA\Google2FA;

class TwoFactorService
{
    public const EMAIL_CODE_TTL = 600;

    public const MAX_CHALLENGE_ATTEMPTS = 5;

    public const RECOVERY_CODE_COUNT = 8;

    public const PENDING_USER_KEY = '2fa:user_id';

    public const PENDING_ATTEMPTS_KEY = '2fa:attempts';

    public const SETUP_SECRET_KEY = '2fa:setup_secret';

    private const TOTP_STEP_TTL = 600;

    public function sendEmailCode(User $user): string
    {
        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        Cache::put($this->emailCodeKey($user), ['hash' => hash('sha256', $code)], self::EMAIL_CODE_TTL);

        Mail::to($user->email)->send(new TwoFactorCode($code));

        return $code;
    }

    public function verifyEmailCode(User $user, string $code): bool
    {
        $record = Cache::get($this->emailCodeKey($user));

        if (! is_array($record) || ! hash_equals($record['hash'], hash('sha256', $code))) {
            return false;
        }

        Cache::forget($this->emailCodeKey($user));

        return true;
    }

    public function forgetEmailCode(User $user): void
    {
        Cache::forget($this->emailCodeKey($user));
    }

    public function generateTotpSecret(): string
    {
        return (new Google2FA)->generateSecretKey();
    }

    public function totpUrl(User $user, string $secret): string
    {
        return (new Google2FA)->getQRCodeUrl((string) config('app.name'), $user->email, $secret);
    }

    public function verifyTotp(User $user, string $secret, string $code): bool
    {
        $lastStep = Cache::get($this->totpStepKey($user));

        $matched = (new Google2FA)->verifyKeyNewer($secret, $code, is_int($lastStep) ? $lastStep : 0);

        if ($matched === false) {
            return false;
        }

        Cache::put($this->totpStepKey($user), $matched, self::TOTP_STEP_TTL);

        return true;
    }

    /**
     * @return array{plain: list<string>, hashes: list<string>}
     */
    public function generateRecoveryCodes(): array
    {
        $plain = [];
        $hashes = [];

        for ($i = 0; $i < self::RECOVERY_CODE_COUNT; $i++) {
            $code = strtoupper(Str::random(5)).'-'.strtoupper(Str::random(5));
            $plain[] = $code;
            $hashes[] = hash('sha256', $code);
        }

        return ['plain' => $plain, 'hashes' => $hashes];
    }

    public function verifyRecoveryCode(User $user, string $code): bool
    {
        $codes = $user->two_factor_recovery_codes;

        if (! is_array($codes)) {
            return false;
        }

        $index = array_search(hash('sha256', strtoupper(trim($code))), $codes, true);

        if ($index === false) {
            return false;
        }

        unset($codes[$index]);
        $user->two_factor_recovery_codes = array_values($codes);
        $user->save();

        return true;
    }

    public function verifyChallengeCode(User $user, string $code): bool
    {
        if ($this->verifyRecoveryCode($user, $code)) {
            return true;
        }

        return match ($user->two_factor_method) {
            'email' => $this->verifyEmailCode($user, $code),
            'totp' => $this->verifyTotp($user, (string) $user->two_factor_secret, $code),
            default => false,
        };
    }

    private function emailCodeKey(User $user): string
    {
        return "2fa:email:{$user->id}";
    }

    private function totpStepKey(User $user): string
    {
        return "2fa:totp_step:{$user->id}";
    }
}