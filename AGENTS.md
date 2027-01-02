# AI Tools Hub

Internal platform where company teams share, categorize and recommend AI tools.
`PLAN.md` holds the decisions, permissions, data model, API and tasks. Read the parts relevant to your task.

## Stack
Laravel 13 (PHP 8.4), Next.js 16 (App Router, TypeScript), Node 24, MySQL 8.4, Redis 8, Nginx, Mailpit, Tailwind 4, shadcn/ui.

## File structure
Target layout. Create folders as tasks need them.
```
.
├── AGENTS.md
├── PLAN.md
├── README.md
├── compose.yaml
├── .env.example
├── .gitignore
├── docker/
│   ├── nginx/default.conf
│   ├── php/Dockerfile
│   └── node/Dockerfile
├── scripts/
│   └── smoke-login.sh
├── backend/
│   ├── app/
│   │   ├── Http/{Controllers/Api,Middleware,Requests,Resources}/
│   │   ├── Models/
│   │   ├── Policies/
│   │   └── Services/        # audit log, 2FA, caching
│   ├── bootstrap/app.php
│   ├── database/{migrations,factories,seeders}/
│   ├── routes/api.php
│   └── tests/Feature/
└── frontend/                # no src/ folder
    ├── app/                 # routes
    ├── components/
    │   ├── ui/              # shadcn/ui
    │   └── admin/
    ├── hooks/
    └── lib/{api.ts,constants.ts,roles.ts}
```

## Shared code — reuse, do not recreate
Backend:
- `backend/tests/TestCase.php` — test helpers: `statefulHeaders()`, `loginAs($email, $password)`, `userByEmail()`, `lastEmailCode()`, `enableEmail()`. Feature tests extend it; never copy-paste these again.
- `backend/app/Http/Controllers/Concerns/InteractsWithToolQueries.php` — shared tool index query/filter building, `loadRelations()`, `PER_PAGE`. Use it in any controller listing tools.
- `backend/app/Policies/ToolPolicy.php` — the single tool visibility implementation (`view`). Check visibility with `can('view', $tool)` + `abort_unless(..., 404)`, never with an inline query.
- `backend/config/two_factor.php` — `two_factor.required` (env `TWO_FACTOR_REQUIRED`, default false). When true, `EnsureTwoFactorConfigured` middleware forces 2FA setup before full login.
- Category/Tag `Update*Request` extend their `Store*Request`; follow that pattern for new resource requests.

Frontend (all under `frontend/`):
- `lib/api.ts` — the only place API calls are made.
- `lib/constants.ts` — `READOUT_LABEL`, `SELECT_CLASS_NAME`. Add new shared class/label constants here.
- `lib/roles.ts` — `formatRole()`; use it for any role name display, never inline `replace(/_/g, " ")`.
- `hooks/use-auth-guard.ts` — `useAuthGuard()`: redirects to /login when unauthenticated.
- `hooks/use-fetch-state.ts` — `useFetchState<T>()`: loading/error/data + reload for client fetches.
- `components/error-layout.tsx` — shared error page layout; all `app/error/*` and `not-found.tsx` compose it.
- `components/{empty-state,error-state,loading,pagination-controls}.tsx` — shared state/pagination UI.
- `components/admin/{admin-sub-nav,owner-only-notice}.tsx` — admin panel navigation and owner gating.

## URLs
App: http://localhost:8080. Nginx sends `/api`, `/sanctum` and `/storage` to Laravel, the rest to Next.js.
Mailpit: http://localhost:8025.

## How to work
- Do one task from `PLAN.md` at a time, respecting "Depends on".
- A task is finished only when its "Done when" check passes. Show the output.
- If a check fails twice, stop and report what you tried.
- Tasks marked "review with the planner": stop after the task and wait for review.
- One commit per task, message in the form `T7: tool CRUD API`.
- Do not change a decision in `PLAN.md` on your own. Ask first.
- Ask before adding a dependency that the plan does not name.

## Commands
Run PHP and Node commands inside the containers. Together these are the full check.
```
docker compose up -d --build
docker compose exec php php artisan migrate:fresh --seed
docker compose exec php php artisan test
docker compose exec node npm run lint
docker compose exec node npx tsc --noEmit
docker compose exec node npm run build
```
`migrate:fresh` deletes all data. Use it only on the local database.
Tests must use a separate test database.

## Conventions
- English for UI text, seed content, code, comments and commits.
- Backend: FormRequest for validation, Policy for permissions, API Resource for output, thin controllers.
- Frontend: all API calls go through `lib/api.ts`, fetched client-side. No server-side fetching of authenticated data.
- Every endpoint has a feature test, including the forbidden case.
- Update `README.md` and `.env.example` in the same commit that changes setup or env variables.

## Security rules
- Permissions are enforced in Laravel. Hiding a button is not protection.
- Every tool query goes through the `visibleTo(user)` scope.
- Never take `status`, `role_id`, `is_active` or `created_by` from input outside the endpoints meant to set them.
- A user with 2FA is not logged in until the code is verified.
- Never log or return passwords, 2FA codes, secrets or recovery codes. The only exception is showing a new secret and recovery codes to their owner once, during setup.
- No tokens in localStorage. No raw HTML in rendered markdown.
- Never commit `.env` or real credentials. Seeded `password` accounts are for local use only.

## Version traps
Check the installed version instead of relying on memory.
- No `app/Http/Kernel.php`: middleware is registered in `bootstrap/app.php`.
- Next.js 16 uses `proxy.ts` instead of `middleware.ts`. This project needs neither.
- Tailwind 4 is configured in CSS, not in `tailwind.config.js`.

## File access
- Read only the files named in the task and what they directly import.
- Search for a symbol before opening whole files.
- Don't explore the repo to "understand the project".
- If you need another file, say which and why first.

## Problem solutions
- If you encounter any problem during implementation, state it clearly before searching for solution.
- Do not plan multiple sections of code all at once unleas they are directly releted. After you have the implementation for one section, implement it before searching solutions for the other sections of code.
- If a solution requiers you to add or change files ot both the backend and the front end. First create the back-end befor thinking about the front-end

## Writing code
- Write code as soon as possible, with the write tool, after a task is given. Experiment and rely on the tests linter and builds to tell you if something is wrong. Audit the code only after every test and build pass.

## Subagents 
- Use subagents for exploring the codebase, running tests and completing sub-tasks. 
- Split the tasks and give each subtask to a different subagent: Run one subagent at a time: check its work and if its valid start the next sub agent. 
- Never run more then one sub-agent at a time
- At the end, give a task to a subagent to validate all of the code changes.