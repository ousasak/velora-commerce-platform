# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in the Velora Store backend API, please report it privately to the project maintainers rather than opening a public issue.

## Operational Security Rules

- Keep production database URLs (`DB_URL`, `DB_DIRECT_URL`) exclusively in Railway environment variables or gitignored `backend/.env.neon`.
- Do not bypass `DatabaseCommandGuard` or `DatabaseTargetGuard` against production Neon hosts without explicit approval (`ALLOW_NEON_COMMANDS=true`).
- Rotate `APP_KEY` and Cloudinary API credentials immediately if exposed.
