# Velora Store — Backend API

Laravel 13 REST API backend for Velora Store (`backend/`).

## Development

```bash
cp .env.local.example .env
composer install
php artisan key:generate
php artisan migrate
php artisan db:seed --class=LocalDevSeeder
php artisan serve
```

Health check endpoint: [http://localhost:8000/api/v1/health](http://localhost:8000/api/v1/health).

## Quality & Tests

```bash
php artisan test
./vendor/bin/pint --test
```

## Documentation

- [System Overview](docs/architecture/system-overview.md)
- [Folder Structure](docs/architecture/folder-structure.md)
- [Design Patterns](docs/architecture/design-patterns.md)
- [API Response Format](docs/api/response-format.md)
- [API v1 Endpoints](docs/api/endpoints/v1-endpoints.md)
- [Database Schema Overview](docs/database/schema/schema-overview.md)
- [Local Development Setup](docs/development/local-setup.md)
- [Railway & Neon Deployment](docs/deployment/railway-neon.md)
