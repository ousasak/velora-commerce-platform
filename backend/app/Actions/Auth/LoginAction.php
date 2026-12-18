<?php

namespace App\Actions\Auth;

use App\Enums\Auth\RoleSlug;
use App\Models\Auth\AdminRefreshSession;
use App\Models\Auth\User;
use App\Services\Auth\AuthService;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Authenticates a user for either the storefront or admin portal and issues JWT session tokens.
 */
class LoginAction
{
    private const ADMIN_REFRESH_TOKEN_TTL_DAYS = 30;

    public function __construct(private readonly AuthService $authService) {}

    /**
     * @return array{user: User, token: string, token_type: string, refresh_token?: string}
     */
    public function execute(string $email, string $password, string $portal): array
    {
        $user = User::query()->where('email', $email)->first();

        if (! $user || ! Hash::check($password, $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials are incorrect.'],
            ]);
        }

        if (! $user->is_active) {
            throw ValidationException::withMessages([
                'email' => ['This account has been deactivated.'],
            ]);
        }

        $isAdminPortal = $portal === 'admin';
        $allowedRoles = $isAdminPortal
            ? RoleSlug::staffSlugs()
            : [RoleSlug::Customer->value];

        if (! $user->hasAnyRole($allowedRoles)) {
            throw ValidationException::withMessages([
                'email' => [
                    $isAdminPortal
                        ? 'Only Super Admin, Admin, or Staff accounts can sign in here.'
                        : 'Only customer accounts can sign in to the store.',
                ],
            ]);
        }

        $token = $this->authService->issuePortalToken($user, $isAdminPortal ? 'admin' : 'store');
        $refreshToken = $isAdminPortal
            ? $this->createAdminRefreshSession($user)
            : null;

        $payload = [
            'user' => $user->load('roles'),
            'token' => $token,
            'token_type' => 'Bearer',
        ];

        if ($refreshToken !== null) {
            $payload['refresh_token'] = $refreshToken;
        }

        return $payload;
    }

    public function createAdminRefreshSession(User $user): string
    {
        $plainToken = Str::random(80);

        AdminRefreshSession::query()->create([
            'user_id' => $user->id,
            'token_hash' => hash('sha256', $plainToken),
            'expires_at' => now()->addDays(self::ADMIN_REFRESH_TOKEN_TTL_DAYS),
        ]);

        return $plainToken;
    }
}
