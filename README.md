# AI Tools Hub

Internal platform where company teams add, categorize, recommend and find AI tools.

- Roles: `owner`, `backend`, `frontend`, `qa`, `designer`, `pm`, `data_scientist`. The owner is the admin.
- New tools go through owner approval: tools added by regular users are `pending`, while tools added by the owner are `approved` immediately.
- Optional 2FA per user, via email code or Google Authenticator.
- Audit log of sensitive actions, viewable by the owner.

**Stack:** Laravel 13 (PHP 8.4), Next.js 16 (App Router, TypeScript), MySQL 8.4, Redis 8, Nginx, Mailpit — all run with Docker Compose.

## Table of contents

1. [Installation and running with Docker](#installation-and-running-with-docker)
2. [Seeded accounts](#seeded-accounts)
3. [Adding tools](#adding-tools)
4. [Roles and permissions](#roles-and-permissions)
5. [API reference](#api-reference)
6. [Development and checks](#development-and-checks)
7. [Error pages](#error-pages)
8. [Troubleshooting](#troubleshooting)
9. [How AI was used](#how-ai-was-used)

## Installation and running with Docker

### Prerequisites

- Docker Desktop (with Docker Compose) installed and **running** — the Docker engine must be active before any `docker compose` command works.
- Free ports `8080` (app) and `8025` (Mailpit) on the host.

### 1. Configure (optional)

Copy the root `.env.example` to `.env` only if you want to change the MySQL credentials or the host ports:

```
MYSQL_DATABASE=ai_tools
MYSQL_USERNAME=ai_tools
MYSQL_PASSWORD=secret
MYSQL_ROOT_PASSWORD=root
NGINX_PORT=8080
MAILPIT_PORT=8025
```

No backend env file is needed: the `php` container copies `backend/.env.example` to `backend/.env` and generates the application key automatically on first start.

### 2. Build and start the containers

```
docker compose up -d --build
```

Services: `php` (Laravel), `node` (Next.js), `nginx` (reverse proxy), `mysql`, `redis`, `mailpit`. On first start the containers also install Composer and npm dependencies automatically. Wait until all containers are healthy:

```
docker compose ps
```

### 3. Prepare the database

```
docker compose exec php php artisan migrate:fresh --seed
```

Warning: `migrate:fresh` deletes all data. Use it only on the local database.

### 4. Open the app

- App: http://localhost:8080
- Mailpit (all outgoing mail, including 2FA email codes): http://localhost:8025

## Seeded accounts

All seeded accounts use the password `password`. They are for local use only.

| Name | Role | Email | Password |
|---|---|---|---|
| Иван Иванов | owner | ivan@admin.local | password |
| Елена Петрова | frontend | elena@frontend.local | password |
| Петър Георгиев | backend | petar@backend.local | password |

Seeding also creates the roles, categories and tags used by the app.

## Adding tools

Any logged-in user can add a tool from the app's tool creation form (or via `POST /api/tools`):

1. Log in with any seeded account (or create a user as the owner from the admin panel).
2. Open the tool creation page and fill in the required fields: name, URL (http/https only), description and usage. Optionally add docs, examples, links, images (jpg/png/webp, max 2 MB each, max 5 per tool), difficulty.
3. Select at least one category and at least one role — the tool is recommended to users of those roles. New categories and tags can be created inline.
4. Submit. Tools added by regular users start as `pending` and become visible to everyone only after the owner approves them (admin panel → pending tools → approve). Tools added by the owner are `approved` immediately. Rejections require a reason and the author sees it.

Note: if a non-owner edits an already approved tool, it goes back to `pending` so approval cannot be bypassed.

## Roles and permissions

Each user has exactly one role. The same role names are also used to mark which roles a tool is recommended for (many-to-many).

Role slugs: `owner`, `backend`, `frontend`, `qa`, `designer`, `pm`, `data_scientist`. The `owner` is the admin.

| Action | Who |
|---|---|
| Add a tool, category or tag | any logged-in user |
| Edit or delete a tool | its author or the owner |
| Rename or delete a category or tag | owner |
| Approve or reject tools, view audit log, manage users | owner |

Visibility rules: everyone sees `approved` tools. `pending` and `rejected` tools are visible only to their author and the owner. All permissions are enforced on the backend (Laravel policies and middleware); hiding a button in the UI is not protection.

## API reference

All endpoints are served under `/api` by Laravel.

### Public endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Health check |
| POST | `/login` | Login (password) |
| POST | `/2fa/verify` | Verify a 2FA code to finish login |
| POST | `/2fa/resend` | Resend a 2FA email code |

### Authenticated endpoints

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

## Development and checks

Run PHP and Node commands inside the containers:

```
docker compose exec php php artisan test
docker compose exec node npm run lint
docker compose exec node npx tsc --noEmit
docker compose exec node npm run build
```

Together these are the full check for the project.

## Error pages

The app ships styled error pages for common HTTP errors, each visually distinct but consistent with the app design:

| Route | Error |
|---|---|
| `/error/401` | Unauthorized |
| `/error/403` | Forbidden |
| `/error/500` (also unhandled UI crashes) | Internal Server Error |
| `/error/502` | Bad Gateway |
| `/error/503` | Service Unavailable |
| `/error/[code]` (e.g. `/error/504`) | Generic error page |

Unknown routes render the app's not-found page (`frontend/app/not-found.tsx`); there is no `/error/404` route.

Nginx intercepts `500`, `502`, `503` and `504` responses from the app and serves the matching styled page while preserving the original status code. The mapping lives in `docker/nginx/default.conf` (`/_err/` internal location).

## Troubleshooting

### The site is not reachable at http://localhost:8080

1. **Is Docker Desktop running?** This is the most common cause. If `docker compose ps` fails with an error about the Docker daemon or `npipe:////./pipe/dockerDesktopLinuxEngine`, start Docker Desktop and wait until the engine is up, then run `docker compose up -d --build` again.
2. **Are the containers healthy?** `docker compose ps` should show `php`, `node`, `nginx`, `mysql`, `redis`, `mailpit` as running/healthy. The `node` container installs npm dependencies on first start and can take a few minutes before it responds.
3. **Check the logs** of the failing service, e.g. `docker compose logs nginx` or `docker compose logs node`.
4. **Port already in use?** If another process holds port 8080, change `NGINX_PORT` in `.env` (see [Configure](#1-configure-optional)) and restart.

### Login fails or 2FA email does not arrive

Open Mailpit at http://localhost:8025 — every outgoing email (including 2FA codes) is captured there. Seeded accounts use the password `password`.

### Database looks empty or stale

Re-run `docker compose exec php php artisan migrate:fresh --seed` (deletes all data; local use only).

## How AI was used

- The project was built with an AI coding assistant (Kilo), using a local model (Qwen4-35B-A3B), working task by task from a written plan (`PLAN.md`). The assistant implemented features, wrote tests and ran the checks, while I reviewed decisions, approved scope and tested everything in the browser. `AGENTS.md` and `PLAN.md` were kept in the repository as the shared context for the assistant.
- `AGENTS.md` and `PLAN.md` were written with the help of Claude (Sonnet 5.6)

The goal was for the development process to be completely free.