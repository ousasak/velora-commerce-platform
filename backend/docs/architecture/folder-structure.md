# Backend Folder Structure (Velora Store)

Streamlined, lean, and idiomatic Laravel architecture adapted to Velora Store's active domains (`Auth`, `Admin`, `Storefront`, `Customer`, `Catalog`, `Order`, `Site`):

```text
backend/
├── app/
│   ├── Http/
│   │   ├── Controllers/Api/V1/
│   │   │   ├── Auth/              # AuthController
│   │   │   ├── Admin/             # Backoffice CRUD & analytics endpoints
│   │   │   ├── Storefront/        # Public catalog, blog, site settings & banners
│   │   │   ├── Customer/          # Authenticated customer profile, addresses & orders
│   │   │   └── HealthController.php
│   │   ├── Requests/
│   │   │   ├── Auth/
│   │   │   ├── Admin/
│   │   │   └── Customer/
│   │   ├── Resources/
│   │   │   ├── Auth/
│   │   │   ├── Admin/
│   │   │   ├── Customer/
│   │   │   └── Storefront/
│   │   └── Middleware/            # EnsureActiveUser, EnsureAnyRole, EnsurePermission
│   ├── Models/
│   │   ├── Auth/                  # User, Role, Permission, AdminRefreshSession
│   │   ├── Catalog/               # Product, Brand, Category, Inventory, Review, ...
│   │   ├── Customer/              # Address, Cart, CartItem, Wishlist, WishlistItem
│   │   ├── Order/                 # Order, OrderItem, Payment, Shipment, Coupon, ...
│   │   ├── Site/                  # SiteSetting, SiteBanner, BlogPost, Setting, Banner
│   │   └── Admin/                 # AdminActivityLog
│   ├── Services/
│   │   ├── Auth/                  # AuthService
│   │   ├── Order/                 # ProductSalesReportService
│   │   ├── Site/                  # AdminSiteAuditService
│   │   └── CloudinaryService.php  # Cloudinary media upload/destroy service
│   ├── Actions/
│   │   ├── Auth/                  # LoginAction, RefreshAdminSessionAction
│   │   ├── Catalog/               # Create/Update/DeleteProductAction, DeleteBrandAction
│   │   └── Customer/              # SaveAddressAction
│   ├── Enums/
│   │   ├── Auth/                  # RoleSlug
│   │   ├── Order/                 # OrderStatus, PaymentStatus
│   │   └── Site/                  # SiteBannerAlignment, SiteMediaKind
│   ├── Exceptions/                # ApiExceptionRenderer
│   ├── Console/Commands/
│   ├── Logging/                   # DatabaseUrlSanitizerTap
│   ├── Observers/                 # SiteSettingObserver, SiteBannerObserver
│   ├── Providers/                 # AppServiceProvider
│   ├── Rules/                     # SafePublicMediaUrl
│   ├── Traits/                    # ApiValidationErrors, GeneratesUniqueSlug
│   └── Support/
├── database/
│   ├── factories/Auth/            # UserFactory
│   ├── migrations/
│   └── seeders/{Core,Catalog,Site}/
├── docs/
└── tests/{Feature,Unit}/
```
