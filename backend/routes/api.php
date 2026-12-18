<?php

use App\Http\Controllers\Api\V1\Admin\BrandController as AdminBrandController;
use App\Http\Controllers\Api\V1\Admin\BrandLogoController as AdminBrandLogoController;
use App\Http\Controllers\Api\V1\Admin\CategoryController as AdminCategoryController;
use App\Http\Controllers\Api\V1\Admin\CouponController as AdminCouponController;
use App\Http\Controllers\Api\V1\Admin\CustomerController as AdminCustomerController;
use App\Http\Controllers\Api\V1\Admin\DashboardController as AdminDashboardController;
use App\Http\Controllers\Api\V1\Admin\InventoryController as AdminInventoryController;
use App\Http\Controllers\Api\V1\Admin\MediaController as AdminMediaController;
use App\Http\Controllers\Api\V1\Admin\OrderController as AdminOrderController;
use App\Http\Controllers\Api\V1\Admin\OrderPaymentController as AdminOrderPaymentController;
use App\Http\Controllers\Api\V1\Admin\ProductController as AdminProductController;
use App\Http\Controllers\Api\V1\Admin\ProductImageController as AdminProductImageController;
use App\Http\Controllers\Api\V1\Admin\ReportController as AdminReportController;
use App\Http\Controllers\Api\V1\Admin\ReviewController as AdminReviewController;
use App\Http\Controllers\Api\V1\Admin\SettingController as AdminSettingController;
use App\Http\Controllers\Api\V1\Admin\SiteBannerController as AdminSiteBannerController;
use App\Http\Controllers\Api\V1\Admin\SiteMediaController as AdminSiteMediaController;
use App\Http\Controllers\Api\V1\Admin\SiteSettingsController as AdminSiteSettingsController;
use App\Http\Controllers\Api\V1\Admin\StoreActivityController as AdminStoreActivityController;
use App\Http\Controllers\Api\V1\Admin\UserController as AdminUserController;
use App\Http\Controllers\Api\V1\Auth\AuthController;
use App\Http\Controllers\Api\V1\Customer\AddressController as AccountAddressController;
use App\Http\Controllers\Api\V1\Customer\OrderController as AccountOrderController;
use App\Http\Controllers\Api\V1\Customer\ProfileController as AccountProfileController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\Storefront\BlogPostController as CatalogBlogPostController;
use App\Http\Controllers\Api\V1\Storefront\BrandController as CatalogBrandController;
use App\Http\Controllers\Api\V1\Storefront\CategoryController as CatalogCategoryController;
use App\Http\Controllers\Api\V1\Storefront\CheckoutController as StorefrontCheckoutController;
use App\Http\Controllers\Api\V1\Storefront\CouponController as StorefrontCouponController;
use App\Http\Controllers\Api\V1\Storefront\PaymentController as StorefrontPaymentController;
use App\Http\Controllers\Api\V1\Storefront\ProductController as CatalogProductController;
use App\Http\Controllers\Api\V1\Storefront\ReviewController as StorefrontReviewController;
use App\Http\Controllers\Api\V1\Storefront\SiteBannerController as CatalogSiteBannerController;
use App\Http\Controllers\Api\V1\Storefront\SiteSettingsController as CatalogSiteSettingsController;
use App\Http\Controllers\Api\V1\Storefront\StoreActivityController as CatalogStoreActivityController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Velora Store API Routes
|--------------------------------------------------------------------------
|
| Base path is /api (configured in bootstrap/app.php). All versioned v1
| endpoints are defined here in one file, grouped by domain.
|
*/

Route::prefix('v1')->group(function (): void {
    // System
    Route::get('/health', HealthController::class);

    // Auth
    Route::prefix('auth')->group(function (): void {
        Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
        Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
        Route::post('/refresh', [AuthController::class, 'refresh'])->middleware('throttle:10,1');
        Route::post('/admin-logout', [AuthController::class, 'adminLogout'])->middleware('throttle:10,1');

        Route::middleware(['auth:api', 'active'])->group(function (): void {
            Route::get('/me', [AuthController::class, 'me']);
            Route::post('/logout', [AuthController::class, 'logout']);
        });
    });

    // Customer Account
    Route::middleware(['auth:api', 'active', 'portal:store'])
        ->prefix('account')
        ->group(function (): void {
            Route::get('/profile', [AccountProfileController::class, 'show']);
            Route::put('/profile', [AccountProfileController::class, 'update']);
            Route::patch('/profile', [AccountProfileController::class, 'update']);
            Route::put('/password', [AccountProfileController::class, 'updatePassword']);

            Route::get('/addresses', [AccountAddressController::class, 'index']);
            Route::post('/addresses', [AccountAddressController::class, 'store']);
            Route::put('/addresses/{address}', [AccountAddressController::class, 'update']);
            Route::patch('/addresses/{address}', [AccountAddressController::class, 'update']);
            Route::delete('/addresses/{address}', [AccountAddressController::class, 'destroy']);

            Route::get('/orders', [AccountOrderController::class, 'index']);
            Route::get('/orders/{order}', [AccountOrderController::class, 'show']);

            Route::get('/reviews', [StorefrontReviewController::class, 'myReviews']);
        });

    // Authenticated Customer Review Submissions & Edits
    Route::middleware(['auth:api', 'active', 'portal:store'])->group(function (): void {
        Route::post('/products/{productKey}/reviews', [StorefrontReviewController::class, 'store'])
            ->middleware('throttle:15,1');
        Route::put('/reviews/{review}', [StorefrontReviewController::class, 'update'])
            ->middleware('throttle:20,1');
    });

    // Public Catalog & Store Content
    Route::prefix('catalog')->group(function (): void {
        Route::get('/brands', [CatalogBrandController::class, 'index']);
        Route::get('/categories', [CatalogCategoryController::class, 'index']);
        Route::get('/products', [CatalogProductController::class, 'index']);
        Route::get('/products/{slug}', [CatalogProductController::class, 'show']);
        Route::get('/products/{productKey}/reviews', [StorefrontReviewController::class, 'index']);
        Route::get('/blog', [CatalogBlogPostController::class, 'index']);
        Route::get('/blog/{slug}', [CatalogBlogPostController::class, 'show'])->name('catalog.blog.show');
    });

    Route::get('/products/{productKey}/reviews', [StorefrontReviewController::class, 'index']);

    Route::get('/site-settings', [CatalogSiteSettingsController::class, 'index']);
    Route::get('/banners', [CatalogSiteBannerController::class, 'index']);
    Route::get('/activities', [CatalogStoreActivityController::class, 'index']);

    // Storefront Checkout, Coupons & Payments (supports guest + authenticated store customers)
    Route::get('/checkout/options', [StorefrontCheckoutController::class, 'options']);
    Route::post('/payments/aba-payway/callback', [StorefrontPaymentController::class, 'abaCallback'])
        ->middleware('throttle:60,1');
    Route::middleware(['portal:store'])->group(function (): void {
        Route::post('/coupons/validate', [StorefrontCouponController::class, 'validateCode'])
            ->middleware('throttle:30,1');
        Route::post('/checkout', [StorefrontCheckoutController::class, 'store'])
            ->middleware('throttle:20,1');
        Route::get('/checkout/orders/{orderNumber}', [StorefrontCheckoutController::class, 'showOrder'])
            ->middleware('throttle:30,1');
        Route::get('/orders/{orderNumber}/payment', [StorefrontPaymentController::class, 'show'])
            ->middleware('throttle:60,1');
        Route::post('/orders/{orderNumber}/payment/initialize', [StorefrontPaymentController::class, 'initialize'])
            ->middleware('throttle:20,1');
        Route::post('/orders/{orderNumber}/payment/verify', [StorefrontPaymentController::class, 'verify'])
            ->middleware('throttle:30,1');
        Route::post('/orders/{orderNumber}/payment-proof', [StorefrontPaymentController::class, 'uploadProof'])
            ->middleware('throttle:15,1');
    });

    // Admin Backoffice
    Route::middleware(['auth:api', 'active', 'portal:admin'])
        ->prefix('admin')
        ->group(function (): void {
            Route::get('/dashboard', AdminDashboardController::class)
                ->middleware('role:super-admin,admin,staff');

            Route::get('/catalog/options', [AdminProductController::class, 'options'])
                ->middleware('permission:products.view');

            Route::post('/media/cloudinary-signature', [AdminMediaController::class, 'cloudinarySignature'])
                ->middleware('permission:products.create,products.update');
            Route::post('/media/local-upload', [AdminMediaController::class, 'localUpload'])
                ->middleware('permission:products.create,products.update');
            Route::post('/media/site-settings', [AdminSiteMediaController::class, 'store'])
                ->middleware('role:admin,super-admin');

            Route::middleware('role:super-admin')->group(function (): void {
                Route::get('/brands', [AdminBrandController::class, 'index']);
                Route::post('/brands', [AdminBrandController::class, 'store']);
                Route::put('/brands/{brand}', [AdminBrandController::class, 'update']);
                Route::delete('/brands/{brand}', [AdminBrandController::class, 'destroy']);
                Route::post('/brands/{brand}/logo', [AdminBrandLogoController::class, 'store']);
            });

            Route::middleware('role:admin,super-admin')->group(function (): void {
                Route::get('/site-settings/{group}', [AdminSiteSettingsController::class, 'showGroup']);
                Route::put('/site-settings/branding', [AdminSiteSettingsController::class, 'updateBranding']);
                Route::put('/site-settings/contact', [AdminSiteSettingsController::class, 'updateContact']);
                Route::put('/site-settings/footer', [AdminSiteSettingsController::class, 'updateFooter']);
                Route::put('/site-settings/seo', [AdminSiteSettingsController::class, 'updateSeo']);

                Route::get('/banners', [AdminSiteBannerController::class, 'index']);
                Route::post('/banners', [AdminSiteBannerController::class, 'store']);
                Route::post('/banners/reorder', [AdminSiteBannerController::class, 'reorder']);
                Route::put('/banners/{banner}', [AdminSiteBannerController::class, 'update']);
                Route::delete('/banners/{banner}', [AdminSiteBannerController::class, 'destroy']);

                Route::get('/activities', [AdminStoreActivityController::class, 'index']);
                Route::post('/activities', [AdminStoreActivityController::class, 'store']);
                Route::post('/activities/reorder', [AdminStoreActivityController::class, 'reorder']);
                Route::put('/activities/{activity}', [AdminStoreActivityController::class, 'update']);
                Route::delete('/activities/{activity}', [AdminStoreActivityController::class, 'destroy']);
            });

            Route::get('/products', [AdminProductController::class, 'index'])
                ->middleware('permission:products.view');
            Route::post('/products', [AdminProductController::class, 'store'])
                ->middleware('permission:products.create');
            Route::get('/products/{product}', [AdminProductController::class, 'show'])
                ->middleware('permission:products.view');
            Route::put('/products/{product}', [AdminProductController::class, 'update'])
                ->middleware('permission:products.update');
            Route::patch('/products/{product}', [AdminProductController::class, 'update'])
                ->middleware('permission:products.update');
            Route::delete('/products/{product}', [AdminProductController::class, 'destroy'])
                ->middleware('permission:products.delete');
            Route::post('/products/{product}/images', [AdminProductImageController::class, 'store'])
                ->middleware('permission:products.update');
            Route::delete('/products/{product}/images/{image}', [AdminProductImageController::class, 'destroy'])
                ->middleware('permission:products.update');

            Route::get('/categories', [AdminCategoryController::class, 'index'])
                ->middleware('permission:categories.view');
            Route::post('/categories', [AdminCategoryController::class, 'store'])
                ->middleware('permission:categories.create');
            Route::get('/categories/{category}', [AdminCategoryController::class, 'show'])
                ->middleware('permission:categories.view');
            Route::put('/categories/{category}', [AdminCategoryController::class, 'update'])
                ->middleware('permission:categories.update');
            Route::patch('/categories/{category}', [AdminCategoryController::class, 'update'])
                ->middleware('permission:categories.update');
            Route::delete('/categories/{category}', [AdminCategoryController::class, 'destroy'])
                ->middleware('permission:categories.delete');

            Route::get('/reviews', [AdminReviewController::class, 'index'])
                ->middleware('permission:reviews.view');
            Route::get('/reviews/{review}', [AdminReviewController::class, 'show'])
                ->middleware('permission:reviews.view');
            Route::post('/reviews/{review}/approve', [AdminReviewController::class, 'approve'])
                ->middleware('permission:reviews.moderate');
            Route::post('/reviews/{review}/reject', [AdminReviewController::class, 'reject'])
                ->middleware('permission:reviews.moderate');

            Route::get('/coupons', [AdminCouponController::class, 'index'])
                ->middleware('permission:coupons.view');
            Route::post('/coupons', [AdminCouponController::class, 'store'])
                ->middleware('permission:coupons.create');
            Route::get('/coupons/{coupon}', [AdminCouponController::class, 'show'])
                ->middleware('permission:coupons.view');
            Route::put('/coupons/{coupon}', [AdminCouponController::class, 'update'])
                ->middleware('permission:coupons.update');
            Route::patch('/coupons/{coupon}', [AdminCouponController::class, 'update'])
                ->middleware('permission:coupons.update');
            Route::delete('/coupons/{coupon}', [AdminCouponController::class, 'destroy'])
                ->middleware('permission:coupons.delete');

            Route::get('/inventory', [AdminInventoryController::class, 'index'])
                ->middleware('permission:inventory.view');
            Route::get('/inventory/movements', [AdminInventoryController::class, 'movements'])
                ->middleware('permission:inventory.view');
            Route::post('/inventory/{inventory}/adjust', [AdminInventoryController::class, 'adjust'])
                ->middleware('permission:inventory.adjust');

            Route::get('/orders', [AdminOrderController::class, 'index'])
                ->middleware('permission:orders.view');
            Route::get('/orders/{order}', [AdminOrderController::class, 'show'])
                ->middleware('permission:orders.view');
            Route::put('/orders/{order}', [AdminOrderController::class, 'update'])
                ->middleware('permission:orders.update');
            Route::patch('/orders/{order}', [AdminOrderController::class, 'update'])
                ->middleware('permission:orders.update');

            Route::get('/orders/{orderNumber}/payment', [AdminOrderPaymentController::class, 'show'])
                ->middleware('permission:payments.view');
            Route::get('/orders/{orderNumber}/payment/receipt', [AdminOrderPaymentController::class, 'receipt'])
                ->middleware('permission:payments.view');
            Route::post('/orders/{orderNumber}/payment/verify', [AdminOrderPaymentController::class, 'verify'])
                ->middleware('permission:payments.verify');
            Route::post('/orders/{orderNumber}/payment/reject', [AdminOrderPaymentController::class, 'reject'])
                ->middleware('permission:payments.verify');
            Route::post('/orders/{orderNumber}/payment/collect', [AdminOrderPaymentController::class, 'collect'])
                ->middleware('permission:payments.collect_cod');

            Route::get('/reports/products', [AdminReportController::class, 'products'])
                ->middleware('permission:reports.view');

            Route::get('/customers', [AdminCustomerController::class, 'index'])
                ->middleware('permission:customers.view');
            Route::get('/customers/{customer}', [AdminCustomerController::class, 'show'])
                ->middleware('permission:customers.view');
            Route::put('/customers/{customer}', [AdminCustomerController::class, 'update'])
                ->middleware('permission:customers.update');
            Route::patch('/customers/{customer}', [AdminCustomerController::class, 'update'])
                ->middleware('permission:customers.update');

            Route::get('/users/options', [AdminUserController::class, 'options'])
                ->middleware('permission:users.view');
            Route::get('/users', [AdminUserController::class, 'index'])
                ->middleware('permission:users.view');
            Route::post('/users', [AdminUserController::class, 'store'])
                ->middleware('permission:users.create');
            Route::get('/users/{user}', [AdminUserController::class, 'show'])
                ->middleware('permission:users.view');
            Route::put('/users/{user}', [AdminUserController::class, 'update'])
                ->middleware('permission:users.update');
            Route::patch('/users/{user}', [AdminUserController::class, 'update'])
                ->middleware('permission:users.update');
            Route::delete('/users/{user}', [AdminUserController::class, 'destroy'])
                ->middleware('permission:users.delete');

            Route::get('/settings', [AdminSettingController::class, 'show'])
                ->middleware('permission:settings.manage');
            Route::put('/settings', [AdminSettingController::class, 'update'])
                ->middleware('permission:settings.manage');
            Route::patch('/settings', [AdminSettingController::class, 'update'])
                ->middleware('permission:settings.manage');
        });
});
