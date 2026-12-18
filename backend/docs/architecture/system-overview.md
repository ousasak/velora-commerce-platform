# System Overview

Velora Store's backend (`backend/`) is a Laravel 13 REST API serving two Next.js clients:

- **Storefront (`user-frontend/`)**: Public catalog, blog, site settings, hero banners, and authenticated customer account (`/api/v1/auth`, `/api/v1/catalog`, `/api/v1/account`, `/api/v1/site-settings`, `/api/v1/banners`).
- **Admin Dashboard (`admin-frontend/`)**: RBAC-protected management portal for brands, products, orders, customers, staff users, store settings, site settings/banners, media uploads, and product sales analytics (`/api/v1/admin/*`).

## Runtime Stack

- **PHP 8.4 + Laravel 13 + Sanctum**
- **PostgreSQL** (`velora_store_db` locally, Neon serverless PostgreSQL in production with separate pooled runtime and direct migration connections)
- **Cloudinary** via `App\Services\CloudinaryService` for product, brand, blog, and site-settings media
- **FrankenPHP** (`Dockerfile` + `docker/Caddyfile`) on Railway
