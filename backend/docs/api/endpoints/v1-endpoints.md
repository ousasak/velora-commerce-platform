# API v1 Endpoints

Base path: `/api/v1` (defined in `routes/api.php`)

## System & Auth (`Api\V1\HealthController`, `Api\V1\Auth\AuthController`)
- `GET /health` — API + database connectivity status
- `POST /auth/register` — Customer registration
- `POST /auth/login` — Customer or Admin portal login (`portal: store | admin`)
- `POST /auth/refresh` — Rotate admin refresh session token (`throttle:10,1`)
- `POST /auth/admin-logout` — Revoke admin refresh + access tokens (`throttle:10,1`)
- `GET /auth/me` — Authenticated user profile (`auth:sanctum`, `active`)
- `POST /auth/logout` — Revoke current Sanctum token (`auth:sanctum`, `active`)

## Customer Account (`Api\V1\Customer\*`, `auth:sanctum` + `active`)
- `GET|PUT|PATCH /account/profile`, `PUT /account/password`
- `GET|POST /account/addresses`, `PUT|PATCH|DELETE /account/addresses/{address}`
- `GET /account/orders`, `GET /account/orders/{order}`

## Public Storefront (`Api\V1\Storefront\*`)
- `GET /catalog/brands`
- `GET /catalog/categories`
- `GET /catalog/products`, `GET /catalog/products/{slug}`
- `GET /catalog/blog`, `GET /catalog/blog/{slug}`
- `GET /site-settings`
- `GET /banners`

## Admin Backoffice (`Api\V1\Admin\*`, `auth:sanctum` + `active`)
- `GET /admin/catalog/options` (`permission:products.view`)
- `POST /admin/media/cloudinary-signature` (`permission:products.create,products.update`)
- `POST /admin/media/site-settings` (`role:admin,super-admin`)
- `GET|POST /admin/brands`, `PUT|DELETE /admin/brands/{brand}`, `POST /admin/brands/{brand}/logo` (`role:super-admin`)
- `GET /admin/site-settings/{group}`, `PUT /admin/site-settings/{branding|contact|footer|seo}` (`role:admin,super-admin`)
- `GET|POST /admin/banners`, `POST /admin/banners/reorder`, `PUT|DELETE /admin/banners/{banner}` (`role:admin,super-admin`)
- `GET|POST /admin/products`, `GET|PUT|PATCH|DELETE /admin/products/{product}`, `POST|DELETE /admin/products/{product}/images*` (`permission:products.*`)
- `GET /admin/orders`, `GET|PUT|PATCH /admin/orders/{order}` (`permission:orders.*`)
- `GET /admin/reports/products` (`permission:reports.view`)
- `GET /admin/customers`, `GET|PUT|PATCH /admin/customers/{customer}` (`permission:customers.*`)
- `GET /admin/users/options`, `GET|POST /admin/users`, `GET|PUT|PATCH|DELETE /admin/users/{user}` (`permission:users.*`)
- `GET|PUT|PATCH /admin/settings` (`permission:settings.manage`)
