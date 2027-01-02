<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\TwoFactorService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class AuthController extends Controller
{
    public function __construct(private readonly AuditLogger $auditLogger)
    {
    }

    public function login(LoginRequest $request)
    {
        if (! Auth::attempt($request->validated())) {
            $this->auditLogger->log(
                'login_failed',
                User::where('email', $request->input('email'))->first(),
                ip: $request->ip(),
            );

            return response()->json(['message' => 'Invalid credentials.'], 401);
        }

        $user = Auth::user();

        if (! $user->is_active) {
            auth('web')->logout();

            $this->auditLogger->log('login_failed', $user, ip: $request->ip());

            return response()->json(['message' => 'Your account is deactivated.'], 403);
        }

        if ($user->two_factor_method !== null) {
            auth('web')->logout();

            $request->session()->regenerate();
            $request->session()->put(TwoFactorService::PENDING_USER_KEY, $user->id);
            $request->session()->put(TwoFactorService::PENDING_ATTEMPTS_KEY, 0);

            return response()->json([
                'message' => 'Two-factor authentication is required.',
                'two_factor_required' => true,
                'two_factor_method' => $user->two_factor_method,
            ], 403);
        }

        if (config('two_factor.required')) {
            $request->session()->regenerate();

            return response()->json([
                'message' => 'Two-factor authentication setup is required.',
                'two_factor_required' => true,
                'two_factor_method' => null,
            ], 403);
        }

        $request->session()->regenerate();

        $this->auditLogger->log('login', $user, ip: $request->ip());

        return new UserResource($user->load('role'));
    }

    public function logout(Request $request)
    {
        $this->auditLogger->log('logout', $request->user(), ip: $request->ip());

        auth('web')->logout();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->noContent();
    }

    public function user(Request $request)
    {
        return new UserResource($request->user()->load('role'));
    }
}