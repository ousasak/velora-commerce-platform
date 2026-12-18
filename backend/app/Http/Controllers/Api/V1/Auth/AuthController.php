<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Actions\Auth\LoginAction;
use App\Actions\Auth\RefreshAdminSessionAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Resources\Auth\UserResource;
use App\Services\Auth\AuthService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use PHPOpenSourceSaver\JWTAuth\JWTGuard;

class AuthController extends Controller
{
    public function __construct(
        private readonly LoginAction $loginAction,
        private readonly RefreshAdminSessionAction $refreshAdminSessionAction,
        private readonly AuthService $authService,
    ) {}

    public function register(RegisterRequest $request): JsonResponse
    {
        $session = $this->authService->registerCustomer([
            'name' => $request->string('name')->toString(),
            'email' => $request->string('email')->toString(),
            'password' => $request->string('password')->toString(),
            'phone' => $request->input('phone'),
        ]);

        return ApiResponse::success([
            ...$session,
            'user' => new UserResource($session['user']),
        ], 'Registration successful', 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $session = $this->loginAction->execute(
            email: $request->string('email')->toString(),
            password: $request->string('password')->toString(),
            portal: $request->string('portal')->toString(),
        );

        return ApiResponse::success([
            ...$session,
            'user' => new UserResource($session['user']),
        ], 'Login successful');
    }

    public function refresh(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'refresh_token' => ['required', 'string', 'max:200'],
        ]);

        $session = $this->refreshAdminSessionAction->execute($validated['refresh_token']);
        if ($session === null) {
            return ApiResponse::error('Invalid or expired refresh session.', 401);
        }

        return ApiResponse::success([
            ...$session,
            'user' => new UserResource($session['user']),
        ], 'Admin session refreshed');
    }

    public function me(Request $request): JsonResponse
    {
        return ApiResponse::success([
            'user' => new UserResource($request->user()->load('roles')),
        ], 'Authenticated user retrieved');
    }

    public function logout(): JsonResponse
    {
        $guard = auth('api');

        if ($guard instanceof JWTGuard && $guard->getToken() !== null) {
            $guard->logout(true);
        }

        return ApiResponse::success(null, 'Logged out successfully');
    }

    public function adminLogout(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'refresh_token' => ['required', 'string', 'max:200'],
        ]);

        $this->authService->revokeAdminSession(
            $validated['refresh_token'],
            $request->bearerToken(),
        );

        return ApiResponse::success(null, 'Logged out successfully');
    }
}
