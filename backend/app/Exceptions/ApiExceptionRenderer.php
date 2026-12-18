<?php

namespace App\Exceptions;

use App\Support\ApiResponse;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Centralizes JSON exception rendering rules for API routes.
 */
class ApiExceptionRenderer
{
    public static function register(Exceptions $exceptions): void
    {
        $exceptions->render(function (AuthenticationException $exception, Request $request): ?JsonResponse {
            if (
                $request->is('api/v1/admin/site-settings*')
                || $request->is('api/v1/admin/banners*')
                || $request->is('api/v1/admin/brands*')
                || $request->is('api/v1/admin/media/site-settings')
            ) {
                return ApiResponse::error('Unauthenticated.', 401);
            }

            return null;
        });

        $exceptions->shouldRenderJsonWhen(
            fn (Request $request): bool => $request->is('api/*') || $request->expectsJson(),
        );
    }
}
