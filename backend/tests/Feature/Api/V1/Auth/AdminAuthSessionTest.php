<?php

namespace Tests\Feature\Api\V1\Auth;

use App\Models\Auth\AdminRefreshSession;
use App\Models\Auth\Role;
use App\Models\Auth\User;
use App\Services\Auth\AuthService;
use Database\Seeders\Core\RolePermissionSeeder;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use PHPOpenSourceSaver\JWTAuth\Facades\JWTAuth;
use Tests\TestCase;

class AdminAuthSessionTest extends TestCase
{
    use DatabaseMigrations;

    public function test_admin_access_token_remains_valid_across_requests_and_new_logins(): void
    {
        $admin = $this->userWithRole('admin');
        $firstLogin = $this->loginAdmin($admin);
        $firstToken = $firstLogin['token'];
        $secondLogin = $this->loginAdmin($admin);

        $this->assertSame(2, substr_count($firstToken, '.'));
        $payload = JWTAuth::setToken($firstToken)->getPayload();
        JWTAuth::unsetToken();
        $this->assertSame('admin', $payload->get('portal'));
        $this->assertSame(1, $payload->get('ver'));
        $this->assertSame(
            AuthService::ADMIN_ACCESS_TOKEN_TTL_MINUTES * 60,
            $payload->get('exp') - $payload->get('iat'),
        );
        $this->assertNotSame($firstToken, $secondLogin['token']);

        $this->withToken($firstToken)->getJson('/api/v1/auth/me')->assertOk();
        $this->withToken($firstToken)->getJson('/api/v1/auth/me')->assertOk();
    }

    public function test_expired_admin_access_token_can_be_refreshed_once(): void
    {
        $admin = $this->userWithRole('admin');
        $login = $this->loginAdmin($admin);
        $accessToken = $login['token'];
        $refreshToken = $login['refresh_token'];

        $this->travel(16)->minutes();

        $this->withToken($accessToken)->getJson('/api/v1/auth/me')->assertUnauthorized();

        $refresh = $this->postJson('/api/v1/auth/refresh', [
            'refresh_token' => $refreshToken,
        ])->assertOk();
        $newAccessToken = $refresh->json('data.token');
        $newRefreshToken = $refresh->json('data.refresh_token');

        $this->assertNotSame($accessToken, $newAccessToken);
        $this->assertNotSame($refreshToken, $newRefreshToken);
        $this->withToken($newAccessToken)->getJson('/api/v1/auth/me')->assertOk();
        $this->postJson('/api/v1/auth/refresh', [
            'refresh_token' => $refreshToken,
        ])->assertUnauthorized();
    }

    public function test_invalid_access_and_refresh_sessions_are_rejected(): void
    {
        $this->withToken('invalid-access-token')
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized();

        $this->postJson('/api/v1/auth/refresh', [
            'refresh_token' => 'invalid-refresh-token',
        ])->assertUnauthorized();

        $login = $this->loginAdmin($this->userWithRole('admin'));
        AdminRefreshSession::query()
            ->where('token_hash', hash('sha256', $login['refresh_token']))
            ->update(['expires_at' => now()->subMinute()]);

        $this->postJson('/api/v1/auth/refresh', [
            'refresh_token' => $login['refresh_token'],
        ])->assertUnauthorized();
    }

    public function test_admin_logout_revokes_access_and_refresh_sessions(): void
    {
        $admin = $this->userWithRole('admin');
        $login = $this->loginAdmin($admin);
        $accessToken = $login['token'];
        $refreshToken = $login['refresh_token'];

        $this->postJson('/api/v1/auth/admin-logout', [
            'refresh_token' => $refreshToken,
        ], [
            'Authorization' => 'Bearer '.$accessToken,
        ])->assertOk();

        $this->assertDatabaseMissing('admin_refresh_sessions', [
            'token_hash' => hash('sha256', $refreshToken),
        ]);
        $this->withToken($accessToken)->getJson('/api/v1/auth/me')->assertUnauthorized();
        $this->postJson('/api/v1/auth/refresh', [
            'refresh_token' => $refreshToken,
        ])->assertUnauthorized();
    }

    public function test_customer_jwt_logout_and_token_version_revocation_work(): void
    {
        $customer = $this->userWithRole('customer');
        $login = $this->postJson('/api/v1/auth/login', [
            'email' => $customer->email,
            'password' => 'password',
            'portal' => 'store',
        ])->assertOk()->json('data');

        $token = $login['token'];
        $payload = JWTAuth::setToken($token)->getPayload();
        JWTAuth::unsetToken();
        $this->assertSame('store', $payload->get('portal'));
        $this->assertSame(
            AuthService::STORE_ACCESS_TOKEN_TTL_MINUTES * 60,
            $payload->get('exp') - $payload->get('iat'),
        );

        $this->withToken($token)->postJson('/api/v1/auth/logout')->assertOk();
        $this->withToken($token)->getJson('/api/v1/auth/me')->assertUnauthorized();

        $secondToken = $this->postJson('/api/v1/auth/login', [
            'email' => $customer->email,
            'password' => 'password',
            'portal' => 'store',
        ])->assertOk()->json('data.token');

        $this->withToken($secondToken)->getJson('/api/v1/auth/me')->assertOk();

        app(AuthService::class)->revokeAllUserSessions($customer->fresh());

        $this->withToken($secondToken)
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized()
            ->assertJsonPath('message', 'Token has been revoked.');
    }

    public function test_deactivating_or_deleting_staff_user_revokes_jwt_and_refresh_sessions(): void
    {
        $this->seed(RolePermissionSeeder::class);

        $owner = $this->userWithRole('super-admin');
        $ownerLogin = $this->loginAdmin($owner);

        $staff = $this->userWithRole('admin');
        $staffLogin = $this->loginAdmin($staff);
        $staffToken = $staffLogin['token'];
        $staffRefresh = $staffLogin['refresh_token'];

        $this->withToken($staffToken)->getJson('/api/v1/auth/me')->assertOk();

        $this->withToken($ownerLogin['token'])
            ->putJson('/api/v1/admin/users/'.$staff->id, [
                'is_active' => false,
            ])
            ->assertOk();

        $this->withToken($staffToken)
            ->getJson('/api/v1/auth/me')
            ->assertForbidden();

        $this->postJson('/api/v1/auth/refresh', [
            'refresh_token' => $staffRefresh,
        ])->assertUnauthorized();

        $anotherStaff = $this->userWithRole('staff');
        $anotherLogin = $this->loginAdmin($anotherStaff);

        $this->withToken($ownerLogin['token'])
            ->deleteJson('/api/v1/admin/users/'.$anotherStaff->id)
            ->assertOk();

        $this->withToken($anotherLogin['token'])
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized();

        $this->postJson('/api/v1/auth/refresh', [
            'refresh_token' => $anotherLogin['refresh_token'],
        ])->assertUnauthorized();
    }

    public function test_cross_portal_tokens_and_password_change_revocation_are_enforced(): void
    {
        $this->seed(RolePermissionSeeder::class);

        $customer = $this->userWithRole('customer');
        $customerLogin = $this->postJson('/api/v1/auth/login', [
            'email' => $customer->email,
            'password' => 'password',
            'portal' => 'store',
        ])->assertOk()->json('data');

        $customerToken = $customerLogin['token'];

        $this->withToken($customerToken)
            ->getJson('/api/v1/admin/products')
            ->assertForbidden()
            ->assertJsonPath('message', 'This token is not authorized for this portal.');

        $admin = $this->userWithRole('admin');
        $adminToken = $this->loginAdmin($admin)['token'];

        $this->withToken($adminToken)
            ->getJson('/api/v1/account/profile')
            ->assertForbidden()
            ->assertJsonPath('message', 'This token is not authorized for this portal.');

        $passwordUpdate = $this->withToken($customerToken)
            ->putJson('/api/v1/account/password', [
                'current_password' => 'password',
                'password' => 'NewPassword123!',
                'password_confirmation' => 'NewPassword123!',
            ])
            ->assertOk();

        $freshToken = $passwordUpdate->json('data.token');
        $this->assertIsString($freshToken);
        $this->assertNotSame($customerToken, $freshToken);

        $this->withToken($customerToken)
            ->getJson('/api/v1/account/profile')
            ->assertUnauthorized();

        $this->withToken($freshToken)
            ->getJson('/api/v1/account/profile')
            ->assertOk();
    }

    public function test_login_endpoint_is_rate_limited(): void
    {
        for ($attempt = 0; $attempt < 10; $attempt++) {
            $this->postJson('/api/v1/auth/login', [
                'email' => 'missing@example.com',
                'password' => 'wrong-password',
                'portal' => 'store',
            ])->assertUnprocessable();
        }

        $this->postJson('/api/v1/auth/login', [
            'email' => 'missing@example.com',
            'password' => 'wrong-password',
            'portal' => 'store',
        ])->assertTooManyRequests();
    }

    /**
     * @return array<string, mixed>
     */
    private function loginAdmin(User $admin): array
    {
        return $this->postJson('/api/v1/auth/login', [
            'email' => $admin->email,
            'password' => 'password',
            'portal' => 'admin',
        ])->assertOk()->json('data');
    }

    private function userWithRole(string $slug): User
    {
        $role = Role::query()->firstOrCreate(
            ['slug' => $slug],
            ['name' => ucfirst($slug), 'description' => 'Test role'],
        );
        $user = User::factory()->create();
        $user->roles()->attach($role);

        return $user;
    }
}
