# Backend — Laravel API

Laravel 13 (PHP 8.4) API for the AI Tools Hub: Sanctum cookie authentication with optional 2FA (email or TOTP), tools with owner approval, categories, tags, roles, admin user management and an audit log. All endpoints are served under `/api` (see `routes/api.php`).

## Running

This component runs inside the Docker Compose stack defined in the repository root; it is not started standalone. From the repository root:

```
docker compose up -d --build
docker compose exec php php artisan migrate:fresh --seed
```

The `php` service runs php-fpm (image: `docker/php/Dockerfile`) and is reached only through the `nginx` service, which also serves the frontend. `migrate:fresh` deletes all data — local use only.

## Conventions

- Validation in FormRequests, permissions in Policies, output in API Resources, thin controllers.
- Every endpoint has a feature test in `tests/Feature/`, including the forbidden case.
- Middleware is registered in `bootstrap/app.php`; there is no `app/Http/Kernel.php`.
- Every tool query goes through the `visibleTo(user)` scope.

## Checks

```
docker compose exec php php artisan test
```

Run from the repository root, inside the containers. See the root `README.md` for setup, seeded accounts and the full API reference, and `AGENTS.md` for operating rules.