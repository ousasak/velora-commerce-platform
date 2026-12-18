<?php

use App\Exceptions\ApiExceptionRenderer;
use App\Http\Middleware\EnsureActiveUser;
use App\Http\Middleware\EnsureAnyRole;
use App\Http\Middleware\EnsurePermission;
use App\Http\Middleware\EnsurePortalToken;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        apiPrefix: 'api',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Railway / reverse proxies terminate TLS in front of the container.
        $middleware->trustProxies(at: '*');

        $middleware->alias([
            'active' => EnsureActiveUser::class,
            'permission' => EnsurePermission::class,
            'portal' => EnsurePortalToken::class,
            'role' => EnsureAnyRole::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        ApiExceptionRenderer::register($exceptions);
    })->create();
