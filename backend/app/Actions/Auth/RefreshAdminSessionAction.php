<?php

namespace App\Actions\Auth;

use App\Enums\Auth\RoleSlug;
use App\Models\Auth\AdminRefreshSession;
use App\Models\Auth\User;
use App\Services\Auth\AuthService;
use Illuminate\Support\Facades\DB;

/**
 * Rotates an admin refresh token and issues a fresh short-lived JWT access token.
 */
class RefreshAdminSessionAction
{
    public function __construct(
        private readonly LoginAction $loginAction,
        private readonly AuthService $authService,
    ) {}

    /**
     * @return array{user: User, token: string, token_type: string, refresh_token: string}|null
     */
    public function execute(string $refreshToken): ?array
    {
        return DB::transaction(function () use ($refreshToken): ?array {
            $session = AdminRefreshSession::query()
                ->where('token_hash', hash('sha256', $refreshToken))
                ->lockForUpdate()
                ->first();

            if (! $session || $session->expires_at->isPast()) {
                $session?->delete();

                return null;
            }

            $user = $session->user()->with('roles')->first();
            if (! $user || ! $user->is_active || ! $user->hasAnyRole(RoleSlug::staffSlugs())) {
                $session->delete();

                return null;
            }

            $session->delete();

            return [
                'user' => $user->load('roles'),
                'token' => $this->authService->issuePortalToken($user, 'admin'),
                'token_type' => 'Bearer',
                'refresh_token' => $this->loginAction->createAdminRefreshSession($user),
            ];
        });
    }
}
