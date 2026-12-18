# Database Schema Overview

Migrations live in `backend/database/migrations/` and target PostgreSQL (`velora_store_db` locally, Neon PostgreSQL in production, SQLite `:memory:` for unit/feature tests).

## Domain Table Groups

- **Auth & RBAC (`App\Models\Auth\*`)**: `users`, `password_reset_tokens`, `sessions`, `personal_access_tokens`, `admin_refresh_sessions`, `roles`, `permissions`, `role_user`, `permission_role`
- **Catalog & Inventory (`App\Models\Catalog\*`)**: `categories`, `brands`, `products`, `product_images`, `product_attributes`, `product_attribute_values`, `product_variants`, `inventories`, `reviews`, `review_images`
- **Customer & Shopping (`App\Models\Customer\*`)**: `addresses`, `carts`, `cart_items`, `wishlists`, `wishlist_items`
- **Orders & Fulfillment (`App\Models\Order\*`)**: `orders`, `order_items`, `payments`, `payment_transactions`, `shipments`, `coupons`, `coupon_usages`
- **Site, CMS & Audit (`App\Models\Site\*`, `App\Models\Admin\*`)**: `banners`, `site_settings`, `site_banners`, `blog_posts`, `settings`, `admin_activity_logs`, `cache`, `jobs`

> **Morph compatibility**: `AppServiceProvider` registers `Relation::morphMap(['App\Models\User' => App\Models\Auth\User::class])` so existing `personal_access_tokens` rows remain valid.
