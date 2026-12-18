# Design Patterns

- **Thin Controllers + FormRequests**: Validation sits in `app/Http/Requests/[Domain]/` (using `ApiValidationErrors`), keeping controllers focused on HTTP orchestration and response mapping.
- **Direct Eloquent Queries**: Standard, idiomatic Eloquent queries directly inside Controllers, Services, and Actions without unnecessary Repository layers.
- **Single-Purpose Actions (`Actions/[Domain]/`)**: Transactional write workflows (`CreateProductAction`, `UpdateProductAction`, `DeleteProductAction`, `DeleteBrandAction`, `LoginAction`, `RefreshAdminSessionAction`, `SaveAddressAction`).
- **Domain Services (`Services/[Domain]/`)**: Multi-step business workflows and analytics reporting (`AuthService`, `ProductSalesReportService`, `AdminSiteAuditService`, `CloudinaryService`).
- **Role-Based Middleware (`role:admin,super-admin`)**: Route-level access enforcement via `EnsureAnyRole` and `EnsurePermission`.
- **Observers & Cache Invalidation (`Observers/` + `Support/*Cache`)**: Model observers (`SiteSettingObserver`, `SiteBannerObserver`) and `CatalogCache::bust()` keep cached storefront reads consistent.
