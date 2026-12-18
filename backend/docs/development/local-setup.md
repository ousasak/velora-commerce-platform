# Local Development Setup

```bash
cd backend
cp .env.local.example .env
composer install
php artisan key:generate
php artisan migrate
php artisan db:seed --class=LocalDevSeeder
php artisan serve
```

Run tests and code-style checks:

```bash
php artisan test
./vendor/bin/pint --test
```
