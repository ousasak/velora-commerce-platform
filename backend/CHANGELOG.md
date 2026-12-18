# Changelog

All notable changes to the Velora Store backend are documented in this file.

## [Unreleased]

### Changed
- Streamlined architecture to Lean & Clean:
  - Removed low-usage `app/DTOs/` layer; converted to native PHP associative arrays and direct parameters.
  - Consolidated `app/Reports/Queries/` into `app/Services/Order/ProductSalesReportService.php`.
  - Consolidated `app/Integrations/Storage/` into `app/Services/CloudinaryService.php`.
  - Migrated `BrandPolicy` to standard `role:super-admin` route middleware and removed `app/Policies/`.
  - Removed `app/Repositories/` (both Contracts and Eloquent implementations) in favor of idiomatic, direct Eloquent querying.
  - Removed `RepositoryServiceProvider` and simplified provider registration.
- Reorganized `backend/app/` into domain-grouped layers (`Models/[Domain]`, `Enums/[Domain]`, `Requests/[Domain]`, `Resources/[Domain]`, `Actions/[Domain]`, `Http/Controllers/Api/V1/{Auth,Admin,Storefront,Customer}`).
- Added shared traits (`ApiValidationErrors`, `GeneratesUniqueSlug`) and centralized `ApiExceptionRenderer`.
- Added `AuthService` into `app/Services/Auth/`, `AdminSiteAuditService` into `app/Services/Site/`, and `ProductSalesReportService` into `app/Services/Order/`.
- Organized `database/factories/Auth/UserFactory`, expanded `docs/`, and added `pint.json`.
