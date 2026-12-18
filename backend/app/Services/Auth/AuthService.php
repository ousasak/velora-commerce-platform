<?php

namespace App\Services\Auth;

use App\Enums\Auth\RoleSlug;
use App\Models\Auth\AdminRefreshSession;
use App\Models\Auth\Role;
use App\Models\Auth\User;
use Illuminate\Support\Facades\DB;
use PHPOpenSourceSaver\JWTAuth\Exceptions\JWTException;
use PHPOpenSourceSaver\JWTAuth\Facades\JWTAuth;

/**
 * Handles customer registration, JWT issuance, and token revocation workflows.
 */
class AuthService
{
    public const ADMIN_ACCESS_TOKEN_TTL_MINUTES = 15;

    public const STORE_ACCESS_TOKEN_TTL_MINUTES = 10080;

    public function issuePortalToken(User $user, string $portal): string
    {
        $ttlMinutes = $portal === 'admin'
            ? self::ADMIN_ACCESS_TOKEN_TTL_MINUTES
            : self::STORE_ACCESS_TOKEN_TTL_MINUTES;

        JWTAuth::factory()->setTTL($ttlMinutes);

        try {
            return JWTAuth::claims(['portal' => $portal])->fromUser($user);
        } finally {
            JWTAuth::customClaims([]);
            JWTAuth::factory()->customClaims([]);
        }
    }

    /**
     * @param  array{name: string, email: string, password: string, phone?: string|null}  $attributes
     * @return array{user: User, token: string, token_type: string}
     */
    public function registerCustomer(array $attributes): array
    {
        $user = DB::transaction(function () use ($attributes): User {
            $user = User::query()->create([
                'name' => $attributes['name'],
                'email' => $attributes['email'],
                'password' => $attributes['password'],
                'phone' => $attributes['phone'] ?? null,
                'is_active' => true,
                'email_verified_at' => now(),
            ]);

            $customerRole = Role::query()->where('slug', RoleSlug::Customer->value)->first();
            if ($customerRole) {
                $user->roles()->sync([$customerRole->id]);
            }

            return $user;
        });

        $token = $this->issuePortalToken($user, 'store');

        return [
            'user' => $user->load('roles'),
            'token' => $token,
            'token_type' => 'Bearer',
        ];
    }

    public function revokeAdminSession(string $refreshToken, ?string $bearerToken): void
    {
        DB::transaction(function () use ($refreshToken): void {
            AdminRefreshSession::query()
                ->where('token_hash', hash('sha256', $refreshToken))
                ->delete();
        });

        if ($bearerToken === null || $bearerToken === '') {
            return;
        }

        try {
            $jwt = JWTAuth::setToken($bearerToken);
            $payload = $jwt->getPayload();

            if ($payload->get('portal') === 'admin') {
                $jwt->invalidate(true);
            }
        } catch (JWTException) {
            // Token may already be expired, invalid, or blacklisted; refresh session cleanup already ran.
        } finally {
            JWTAuth::unsetToken();
        }
    }

    public function revokeAllUserSessions(User $user): void
    {
        DB::transaction(function () use ($user): void {
            $user->forceFill([
                'token_version' => ((int) ($user->token_version ?? 1)) + 1,
            ])->save();

            AdminRefreshSession::query()
                ->where('user_id', $user->id)
                ->delete();
        });
    }
}
