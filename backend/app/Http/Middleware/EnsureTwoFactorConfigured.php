<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureTwoFactorConfigured
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! config('two_factor.required')) {
            return $next($request);
        }

        if ($user === null || $user->two_factor_method !== null) {
            return $next($request);
        }

        if ($request->is('api/user', 'api/logout', 'api/2fa/setup/*', 'api/2fa/confirm')) {
            return $next($request);
        }

        return response()->json([
            'message' => 'Two-factor authentication setup is required.',
            'two_factor_required' => true,
            'two_factor_method' => null,
        ], 403);
    }
}