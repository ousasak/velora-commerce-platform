<?php

namespace App\Providers;

use App\Models\Auth\User;
use App\Models\Site\SiteBanner;
use App\Models\Site\SiteSetting;
use App\Models\Site\StoreActivity;
use App\Observers\SiteBannerObserver;
use App\Observers\SiteSettingObserver;
use App\Observers\StoreActivityObserver;
use App\Support\DatabaseCommandGuard;
use App\Support\NeonDatabaseUrl;
use Illuminate\Console\Events\CommandStarting;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Relation::morphMap([
            'App\Models\User' => User::class,
        ]);

        // Clear cached JWT tokens across sequential requests in Octane/testing workers.
        $this->app->rebinding('request', static function ($app, Request $request): void {
            if ($app->resolved('tymon.jwt')) {
                $app->make('tymon.jwt')->unsetToken();
            }

            if ($app->resolved('tymon.jwt.auth')) {
                $app->make('tymon.jwt.auth')->unsetToken();
            }

            if ($request->bearerToken() !== null && $app->resolved('auth')) {
                $guard = $app->make('auth')->guard('api');
                if (method_exists($guard, 'forgetUser')) {
                    $guard->forgetUser();
                }
            }
        });

        SiteSetting::observe(SiteSettingObserver::class);
        SiteBanner::observe(SiteBannerObserver::class);
        StoreActivity::observe(StoreActivityObserver::class);

        if ($this->app->runningInConsole()) {
            Event::listen(CommandStarting::class, static function (CommandStarting $event): void {
                if (! DatabaseCommandGuard::isDatabaseCommand($event->command)) {
                    return;
                }

                $option = $event->input->getParameterOption('--database');
                $connectionName = is_string($option) && $option !== '' ? $option : null;

                DatabaseCommandGuard::assertSafe($event->command, $connectionName);
            });
        }

        $runtimeUrl = config('database.connections.pgsql.url');

        if (
            config('app.env') === 'production'
            && config('database.default') === 'pgsql'
            && NeonDatabaseUrl::isNeonDirect(is_string($runtimeUrl) ? $runtimeUrl : null)
        ) {
            Log::warning(
                'Runtime DB_URL uses a direct Neon endpoint. The app will continue with it; a pooled endpoint is recommended for runtime traffic.'
            );
        }
    }
}
