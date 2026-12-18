<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Cross-Origin Resource Sharing (CORS) Configuration
    |--------------------------------------------------------------------------
    |
    | Velora Store allows the user and admin Next.js frontends to call the API.
    |
    */

    'paths' => ['api/*'],

    'allowed_methods' => ['*'],

    'allowed_origins' => array_values(array_filter([
        env('FRONTEND_USER_URL', 'http://localhost:3000'),
        env('FRONTEND_ADMIN_URL', 'http://localhost:3001'),
        env('APP_ENV', 'production') !== 'production' ? 'http://localhost:3011' : null,
    ])),

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => true,

];
