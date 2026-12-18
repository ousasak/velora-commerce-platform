# Contributing to Velora Store Backend

1. Follow the domain-oriented directory layout documented in [folder-structure.md](docs/architecture/folder-structure.md).
2. Keep controllers thin: validate via FormRequests, read via Eloquent or Domain Services, mutate via Actions/Services, and serialize via API Resources + `ApiResponse`.
3. Format PHP code with Laravel Pint before committing:
   ```bash
   ./vendor/bin/pint
   ```
4. Run the PHPUnit suite against the in-memory SQLite configuration:
   ```bash
   php artisan test
   ```
5. Never commit `.env`, `.env.neon`, or database credentials.
