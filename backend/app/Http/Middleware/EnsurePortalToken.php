<?php

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use PHPOpenSourceSaver\JWTAuth\Exceptions\JWTException;
use PHPOpenSourceSaver\JWTAuth\JWTGuard;
use Symfony\Component\HttpFoundation\Response;

/**
 * Ensures a presented JWT matches the expected portal claim ('admin' or 'store').
 */
class EnsurePortalToken
{
    public function handle(Request $request, Closure $next, string $expectedPortal): Response
    {
        $guard = auth('api');

        if ($guard instanceof JWTGuard && $guard->getToken() !== null) {
            try {
                $portal = $guard->payload()->get('portal');
            } catch (JWTException) {
                return ApiResponse::error('Unauthenticated.', 401);
            }

            if ($portal !== $expectedPortal) {
                return ApiResponse::error('This token is not authorized for this portal.', 403);
            }
        }

        return $next($request);
    }
}
