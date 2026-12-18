# Railway & Neon Deployment

- **Runtime**: `backend/Dockerfile` builds a PHP 8.4 FrankenPHP container (`docker/Caddyfile` + `docker/entrypoint.sh`).
- **Healthcheck**: `backend/railway.toml` probes `/up`.
- **Database Safety**:
  - Pooled Neon URL is used for runtime traffic (`DB_URL`).
  - Direct Neon URL (`DB_DIRECT_URL` / `pgsql_direct`) is used for migrations.
  - `DatabaseCommandGuard` blocks Artisan database commands against `neon.tech` hosts unless `ALLOW_NEON_COMMANDS=true` is explicitly set for a single approved command.
