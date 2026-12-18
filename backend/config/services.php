<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'cloudinary' => [
        'cloud_name' => env('CLOUDINARY_CLOUD_NAME'),
        'api_key' => env('CLOUDINARY_API_KEY'),
        'api_secret' => env('CLOUDINARY_API_SECRET'),
        'folder' => env('CLOUDINARY_FOLDER', 'velora-store/products'),
        'url' => env('CLOUDINARY_URL'),
        'ca_bundle' => env('CLOUDINARY_CA_BUNDLE', ''),
    ],

    'bakong' => [
        'enabled' => filter_var(env('BAKONG_ENABLED', false), FILTER_VALIDATE_BOOLEAN),
        'base_url' => rtrim((string) env('BAKONG_BASE_URL', 'https://api-bakong.nbc.gov.kh'), '/'),
        'token' => env('BAKONG_TOKEN'),
        'account_id' => env('BAKONG_ACCOUNT_ID'),
        'merchant_name' => env('BAKONG_MERCHANT_NAME', 'Velora Store'),
        'merchant_city' => env('BAKONG_MERCHANT_CITY', 'PHNOM PENH'),
        'currency' => strtoupper((string) env('BAKONG_CURRENCY', 'USD')),
        'qr_ttl_minutes' => max(1, (int) env('BAKONG_QR_TTL_MINUTES', 15)),
    ],

    'aba_payway' => [
        'enabled' => filter_var(env('ABA_PAYWAY_ENABLED', false), FILTER_VALIDATE_BOOLEAN),
        'sandbox' => filter_var(env('ABA_PAYWAY_SANDBOX', true), FILTER_VALIDATE_BOOLEAN),
        'merchant_id' => env('ABA_PAYWAY_MERCHANT_ID'),
        'api_key' => env('ABA_PAYWAY_API_KEY'),
        'api_url' => rtrim((string) env(
            'ABA_PAYWAY_API_URL',
            filter_var(env('ABA_PAYWAY_SANDBOX', true), FILTER_VALIDATE_BOOLEAN)
                ? 'https://checkout-sandbox.payway.com.kh'
                : 'https://checkout.payway.com.kh'
        ), '/'),
        'callback_url' => env('ABA_PAYWAY_CALLBACK_URL'),
    ],

    'telegram' => [
        'enabled' => filter_var(env('TELEGRAM_ENABLED', false), FILTER_VALIDATE_BOOLEAN),
        'bot_token' => env('TELEGRAM_BOT_TOKEN'),
        'chat_id' => env('TELEGRAM_CHAT_ID'),
        'api_base' => rtrim((string) env('TELEGRAM_API_BASE', 'https://api.telegram.org'), '/'),
    ],

];
