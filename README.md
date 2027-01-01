# AI Tools Hub

Internal platform where company teams add, categorize, recommend and find AI tools.

- Roles: `owner`, `backend`, `frontend`, `qa`, `designer`, `pm`, `data_scientist`. The owner is the admin.
- New tools go through owner approval: tools added by regular users are `pending`, while tools added by the owner are `approved` immediately.
- Optional 2FA per user, via email code or Google Authenticator.
- Audit log of sensitive actions, viewable by the owner.

Stack: Laravel 13 (PHP 8.4), Next.js 16 (App Router, TypeScript), MySQL 8.4, Redis 8, Nginx, Mailpit, all run with Docker Compose.

## Setup

Requirements: Docker with Docker Compose.

1. Optionally copy the root `.env.example` to `.env` if you want to change the MySQL credentials or the host ports:

   ```
   MYSQL_DATABASE=ai_tools
   MYSQL_USERNAME=ai_tools
   MYSQL_PASSWORD=secret
   MYSQL_ROOT_PASSWORD=root
   NGINX_PORT=8080
   MAILPIT_PORT=8025
   ```

2. Build and start all containers:

   ```
   docker compose up -d --build
   ```

   Services: `php` (Laravel), `node` (Next.js), `nginx` (reverse proxy), `mysql`, `redis`, `mailpit`. The `php` container copies `backend/.env.example` to `backend/.env` and generates the application key automatically on first start, so no backend env file needs to be created by hand.

3. Migrate and seed the database:

   ```
   docker compose exec php php artisan migrate:fresh --seed
   ```

   Warning: `migrate:fresh` deletes all data. Use it only on the local database.

Then open the app at http://localhost:8080. Mailpit UI is at http://localhost:8025 — all outgoing mail (including 2FA email codes) is captured there.

## Seeded accounts

All seeded accounts use the password `password`. They are for local use only.

| Name | Role | Email | Password |
|---|---|---|---|
| Иван Иванов | owner | ivan@admin.local | password |
| Елена Петрова | frontend | elena@frontend.local | password |
| Петър Георгиев | backend | petar@backend.local | password |

Seeding also creates the roles, categories and tags used by the app.

## API

All endpoints are served under `/api` by Laravel.

### Public

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Health check |
| POST | `/login` | Login (password) |
| POST | `/2fa/verify` | Verify a 2FA code to finish login |
| POST | `/2fa/resend` | Resend a 2FA email code |

### Authenticated

| Method | Path | Description |
|---|---|---|
| GET | `/user` | Current user |
| POST | `/logout` | Logout |
| GET | `/dashboard` | Dashboard data |
| GET | `/profile/tools` | Tools of the current user |
| POST | `/2fa/setup/{method}` | Start 2FA setup (`email` or `totp`) |
| POST | `/2fa/confirm` | Confirm and enable 2FA |
| DELETE | `/2fa` | Disable 2FA |
| GET | `/roles` | List roles |
| GET/POST | `/categories` | List / create categories |
| PATCH/DELETE | `/categories/{category}` | Update / delete a category |
| GET/POST | `/tags` | List / create tags |
| PATCH/DELETE | `/tags/{tag}` | Update / delete a tag |
| GET/POST | `/tools` | List / create tools |
| GET | `/tools/{tool}` | Show a tool |
| PATCH/DELETE | `/tools/{tool}` | Update / delete a tool |
| POST | `/tools/{tool}/images` | Upload a tool image |
| DELETE | `/tools/{tool}/images/{image}` | Delete a tool image |

### Admin (owner only)

| Method | Path | Description |
|---|---|---|
| GET | `/admin/tools` | All tools, filter by `search`, `role`, `category`, `status` |
| POST | `/admin/tools/{tool}/approve` | Approve a pending tool |
| POST | `/admin/tools/{tool}/reject` | Reject a tool with a reason |
| GET | `/admin/audit-logs` | Audit log |
| GET/POST | `/admin/users` | List / create users |
| PATCH | `/admin/users/{user}` | Update a user |
| POST | `/admin/users/{user}/reset-2fa` | Reset a user's 2FA |

`GET /tools` supports filters: `search`, `role`, `category`, `tags[]`, plus `page` for pagination. `GET /admin/tools` supports the same idea plus `status` (`pending`, `approved`, `rejected`).

## Development / checks

Run PHP and Node commands inside the containers:

```
docker compose exec php php artisan test
docker compose exec node npm run lint
docker compose exec node npx tsc --noEmit
docker compose exec node npm run build
```

Together these are the full check for the project.

## How AI was used

- The project was built with an AI coding assistant (Kilo), using a local model (Qwen4-35B-A3B), working task by task from a written plan (`PLAN.md`). The assistant implemented features, wrote tests and ran the checks, while a human reviewed decisions, approved scope and tested everything in the browser. `AGENTS.md` and `PLAN.md` were kept in the repository as the shared context for the assistant.
- `AGENTS.md` and `PLAN.md` were written with the help of Cloude (Sonnet 5.6)

The goal was for the development process to be completely free.