<?php

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use PHPOpenSourceSaver\JWTAuth\Exceptions\JWTException;
use PHPOpenSourceSaver\JWTAuth\JWTGuard;
use Symfony\Component\HttpFoundation\Response;

/**
 * Ensures the authenticated user account is active and its JWT version has not been revoked.
 */
class EnsureActiveUser
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && ! $user->is_active) {
            return ApiResponse::error('This account has been deactivated.', 403);
        }

        if ($user) {
            $guard = auth('api');

            if ($guard instanceof JWTGuard && $guard->getToken() !== null) {
                try {
                    $tokenVersion = (int) $guard->payload()->get('ver', 0);
                } catch (JWTException) {
                    return ApiResponse::error('Unauthenticated.', 401);
                }

                if ($tokenVersion !== (int) ($user->token_version ?? 1)) {
                    return ApiResponse::error('Token has been revoked.', 401);
                }
            }
        }

        return $next($request);
    }
}
