# AI Tools Hub - Plan

## Goal
An internal web platform where company teams (owner, backend, frontend, QA, designer, PM, data scientist) add, categorize, recommend and find AI tools.
Includes login with optional 2FA (email or Google Authenticator), user management, role-aware dashboard, tool CRUD, owner approval panel, caching and audit log.

## Context
**Stack:** Laravel 13 (PHP 8.4), Next.js 16 (App Router, TypeScript), Node 24, MySQL 8.4, Redis 8, Nginx, Mailpit, Tailwind CSS 4, shadcn/ui.

**Layout:**
```
compose.yaml
docker/        # nginx conf, PHP Dockerfile
backend/       # Laravel
frontend/      # Next.js
README.md
```

**URL:** everything at `http://localhost:8080`. Nginx sends `/api`, `/sanctum`, `/storage` to Laravel and the rest to Next.js. Mailpit UI at `:8025`.

**Commands (the standard check is all of these):**
```
docker compose up -d --build
docker compose exec php php artisan migrate:fresh --seed
docker compose exec php php artisan test
docker compose exec node npm run lint
docker compose exec node npx tsc --noEmit
docker compose exec node npm run build
```

**Conventions:**
- UI text, seed content, code, comments and commits in English.
- Backend: FormRequest for validation, Policy for permissions, API Resource for output, thin controllers.
- Frontend: all data is fetched client-side through one `lib/api.ts`. No server-side fetching of authenticated data.
- Every endpoint gets a feature test, including the "forbidden" case.
- One commit per task.

**Version traps (check the installed version, do not rely on memory):**
- Laravel 11+ has no `app/Http/Kernel.php`. Middleware is registered in `bootstrap/app.php`.
- Next.js 16 renamed `middleware.ts` to `proxy.ts`. This project needs neither.
- Tailwind 4 is configured in CSS, not `tailwind.config.js`.

## Decisions
**Auth and security**
- Sanctum SPA cookie auth with CSRF, no tokens in localStorage - safer, and one origin avoids CORS.
- No public registration; the owner creates users (the seeder provides the first ones) - internal system.
- Deactivate users instead of deleting them - keeps tool authorship and the audit log. A deactivated user cannot log in and loses access on the next request.
- The last active owner cannot be deactivated or demoted.
- 2FA is opt-in per user (env `TWO_FACTOR_REQUIRED=false`) - seeded accounts must log in with just a password.
- A user with 2FA is NOT logged in after the password step. Only a pending user id goes in the session until the code is verified.
- Laravel is the only authority on permissions. Frontend hiding is cosmetic.

**Roles and permissions**
- Each user has one role. The same `roles` table is used for tool recommendations (many-to-many).
- Role slugs: owner, backend, frontend, qa, designer, pm, data_scientist. `owner` is the admin.

| Action | Who |
|---|---|
| Add a tool, category or tag | any logged-in user |
| Edit or delete a tool | its author or owner |
| Rename or delete a category or tag | owner |
| Approve or reject, view audit log, manage users | owner |

**Tool lifecycle**
- New tools are `pending`. Owner's own tools are `approved` immediately.
- Everyone sees `approved`. `pending` and `rejected` are visible to the author and owner only.
- A non-owner editing an approved tool returns it to `pending` - otherwise approval can be bypassed.
- Rejection requires a reason.

**Data**
- `users`: role_id, is_active, two_factor_method (null|email|totp), two_factor_secret (encrypted), two_factor_recovery_codes (encrypted)
- `tools`: name, slug, url, docs_url, docs_markdown, description, usage, examples, difficulty (null|beginner|intermediate|advanced), status, rejection_reason, created_by, reviewed_by, reviewed_at, soft deletes
- `categories`, `tags`, `roles`, with pivots `category_tool`, `tag_tool`, `role_tool`
- `tool_links`: type (example|video|docs|other), url, label - new link kinds need no migration
- `tool_images`: path, original_name, sort_order
- `audit_logs`: user_id, action, subject_type, subject_id, changes (JSON), ip, created_at

**Required tool fields:** name, url, description, usage, at least one category, at least one role.

**Other**
- Redis caches the category list and tool counts, cleared on every write that affects them.
- Email is sent synchronously, no queue worker - login must not depend on a worker.
- Mailpit instead of Mailhog - Mailhog is no longer maintained.
- Uploads: jpg, png, webp only (no SVG), max 2 MB each, max 5 per tool. Stored on the public disk under random names.
- URLs accept only http and https. Markdown is rendered with raw HTML disabled.

## API (all under `/api`)
```
POST   /login   POST /logout   GET /user
POST   /2fa/verify   POST /2fa/resend
POST   /2fa/setup/{method}   POST /2fa/confirm   DELETE /2fa
GET    /roles
GET|POST /categories      PATCH|DELETE /categories/{id}
GET|POST /tags            PATCH|DELETE /tags/{id}
GET|POST /tools           GET|PATCH|DELETE /tools/{id}
POST   /tools/{id}/images   DELETE /tools/{id}/images/{image}
GET    /dashboard
GET    /admin/tools        POST /admin/tools/{id}/approve|reject
GET    /admin/audit-logs
GET|POST /admin/users   PATCH /admin/users/{id}
POST   /admin/users/{id}/reset-2fa
```
`GET /tools` filters: `search` (name), `role`, `category`, `tags[]`, `page`. `/admin/tools` adds `status`.

## Tasks

### T1 Docker skeleton
- Goal: all containers start; Laravel and Next.js are reachable through Nginx.
- Files: `compose.yaml`, `docker/`, `backend/`, `frontend/`, `.env.example`
- Steps: services php, nginx, node, mysql, redis, mailpit with healthchecks; `composer create-project laravel/laravel`; `php artisan install:api`; `npx create-next-app` (TS, Tailwind, App Router); add `GET /api/health`.
- Done when: `curl -f localhost:8080/api/health` and `curl -f localhost:8080/` both succeed from a clean clone.

### T2 Schema, models, seeders
- Goal: all tables, relations and demo data exist.
- Files: migrations, models, factories, seeders
- Steps: tables from Decisions; seed all 7 roles, the users below, about 5 categories, 8 tags, 10 tools in mixed statuses.

| Name | Role | Email | Password |
|---|---|---|---|
| Иван Иванов | owner | ivan@admin.local | password |
| Елена Петрова | frontend | elena@frontend.local | password |
| Петър Георгиев | backend | petar@backend.local | password |

- Done when: `migrate:fresh --seed` runs twice cleanly; a test asserts the relations and three users.
- Depends on: T1

### T3 Authentication (review with the planner)
- Goal: login, logout and current user work with cookies.
- Steps: `statefulApi()`; set `SANCTUM_STATEFUL_DOMAINS` and session domain; Redis sessions; rate limit login to 5 per minute; regenerate session on login, invalidate on logout.
- Done when: feature tests pass, and `scripts/smoke-login.sh` (csrf-cookie, login, /api/user through Nginx) succeeds for all three users and gets 401 after logout.
- Depends on: T2

### T4 Frontend shell, login, dashboard
- Goal: a user can log in and see "Welcome, {name}! Your role is {Role}."
- Steps: shadcn/ui; `lib/api.ts` (credentials, `X-XSRF-TOKEN`, 401 handling); layout with logo and login button; landing shows current time and user ID when logged in (render time on the client only, to avoid hydration errors); navigation and buttons depend on role; toasts.
- Done when: lint, tsc, build pass; manual login as each seeded user shows the correct greeting and menu.
- Depends on: T3

### T5 Role middleware and audit log
- Goal: routes can be limited by role; changes are recorded.
- Steps: `role:owner` middleware alias; `AuditLogger` service; log login, failed login, logout. Never log passwords, codes or secrets.
- Done when: tests show a non-owner gets 403 and log rows are written.
- Depends on: T3

### T6 Roles, categories, tags API with caching
- Goal: lists and management endpoints work; category list is cached in Redis.
- Steps: policies per the table; unique names (case-insensitive); block deleting a category that has tools; clear the cache on create, update, delete.
- Done when: tests include "list, create, list again shows the new item".
- Depends on: T5

### T7 Tool CRUD API (review with the planner)
- Goal: create, list, filter, view, edit, delete with the lifecycle rules.
- Steps: ToolPolicy and a `visibleTo(user)` scope used by every query; save tool and relations in one transaction; accept `tool_links`; `status` is never taken from user input; filters grouped so an OR cannot bypass the visibility scope; audit create, update, delete.
- Done when: tests cover each row of the permission table, another user's pending tool returns 404 and is absent from filtered lists, and editing an approved tool resets it to pending.
- Depends on: T6

### T8 Screenshot upload
- Goal: images can be added and removed by author or owner.
- Steps: validate MIME and size; `storage:link`; raise Nginx `client_max_body_size` and PHP upload limits; delete files when an image is removed; an upload by a non-owner on an approved tool returns it to pending.
- Done when: tests with `Storage::fake` reject SVG, oversized files and a sixth image.
- Depends on: T7

### T9 Tool list and detail pages
- Goal: card grid with filters by name, role, category, tags; detail page.
- Steps: filters kept in the URL query (wrap `useSearchParams` in Suspense); pagination; loading, empty and error states; status badge.
- Done when: build passes; each filter alone and combined returns the expected seeded tools.
- Depends on: T4, T7

### T10 Add and edit tool
- Goal: one `ToolForm` used by the add page and the edit modal.
- Steps: multiselect for roles, categories, tags; create a new category or tag inline; markdown docs field; links; image upload; show server validation errors per field; confirm modal for delete; toasts.
- Done when: build passes; add, edit, delete work in the browser, including an image.
- Depends on: T8, T9

### T11 Admin panel
- Goal: owner reviews, approves and rejects tools; sees audit log.
- Steps: admin endpoints behind `role:owner`; filters by category, status, role; reject modal with reason; cached counts by status on the dashboard; author sees the rejection reason.
- Done when: tests show counts change right after approve, reject and delete; non-owner gets 403.
- Depends on: T10

### T12 2FA backend: email and Google Authenticator (review with the planner)
- Goal: setup, confirm, login challenge, disable.
- Steps: `pragmarx/google2fa`; a method is active only after one code is confirmed; email codes are 6 digits, stored hashed, expire in 10 minutes, single use; 5 attempts then restart login; rate limit verify and resend; reject a reused TOTP step; 8 single-use recovery codes, stored hashed; disabling or changing needs the password; audit these events.
- Done when: tests prove that after the password step `/api/user` returns 401, and that expired, reused and wrong codes fail.
- Depends on: T5

### T13 User management (review with the planner)
- Goal: the owner can add, edit, deactivate and reactivate users.
- Files: admin user controller, FormRequests, `active` middleware, admin users page
- Steps: list with search and role filter; create with name, email, role, initial password (min 8); edit name, email, role, password; reset another user's 2FA; apply `active` middleware to all authenticated routes and check it at login and 2FA verify; audit every change.
- Done when: tests show a non-owner gets 403, a deactivated user's open session gets 401, the last owner cannot be deactivated or demoted, and a new user can log in.
- Depends on: T11, T12

### T14 2FA screens and profile
- Goal: profile page shows name, email, role, own tools, and 2FA settings.
- Steps: choose method; QR code generated locally (never send the secret to an external QR service); recovery codes shown once; login code screen with resend.
- Done when: each method works end to end in the browser (email via Mailpit).
- Depends on: T4, T12

### T15 Polish and handover
- Goal: responsive, accessible, documented.
- Steps: mobile menu; check 375 px width; labels, focus states, keyboard use in modals, contrast AA; dashboard "Recommended for your role"; README with setup, seeded accounts, API list, and a short note on how AI was used.
- Done when: the standard check passes from a clean clone; manual pass on mobile width and keyboard only.
- Depends on: T13, T14

## Open questions
None.

## Escalation
If a task fails its check twice, stop and report what was tried instead of retrying.
