# AI Documentation

This document describes how AI agents are used in this project, provides context for continuing development, and establishes coding conventions for AI agents.

## AI agents

### How AI is used in this project

The project was built with an AI coding assistant (Kilo) working task by task from a written plan. The assistant implements features, writes tests and runs the checks; a human reviews decisions, approves scope and tests everything in the browser.

Two files in the repository root are the shared context for the assistant and must stay up to date:

- **`AGENTS.md`** — the agent's operating rules: stack, target file structure, URLs, commands, coding conventions, security rules, version traps and how to solve problems. Read it first before making changes.
- **`PLAN.md`** — the full plan: decisions (data model, permissions, API), the task list with dependencies, and the "Done when" acceptance criteria for each task.

### Agent workflow rules

Read `AGENTS.md` for the operating rules (how to work, commands, conventions, security rules, version traps) and `PLAN.md` for the plan. They are the single source of truth; this document does not restate them.

## Agent context and conventions

### File structure overview

Agents should know the file structure to avoid reading every file for simple tasks. Key locations:

**Backend (Laravel):**
- Controllers: `backend/app/Http/Controllers/Api/`
- Models: `backend/app/Models/`
- Migrations: `backend/database/migrations/`
- Routes: `backend/routes/api.php`
- Tests: `backend/tests/Feature/`
- Policies: `backend/app/Policies/`
- Services: `backend/app/Services/`

**Frontend (Next.js):**
- Pages: `frontend/app/` (App Router)
- Components: `frontend/components/`
  - `ui/` - shadcn/ui components
  - `admin/` - Admin panel components
  - `tools/` - Tool-related components
- API client: `frontend/lib/api.ts` (single source for all API calls)
- Hooks: `frontend/hooks/`
- Utilities: `frontend/lib/`

**Infrastructure:**
- Docker config: `docker/` (nginx, php, node)
- Compose: `compose.yaml`
- Nginx config: `docker/nginx/default.conf`

### Coding conventions

#### Backend (PHP/Laravel)

**Controllers:**
- Keep controllers thin - business logic goes in Services
- Use FormRequests for all validation (no inline validation)
- Use API Resources for all output transformation
- Use Policies for authorization checks (`$this->authorize()` or `abort_unless()`)

**Models:**
- Use Eloquent relationships with explicit `$fillable` arrays
- Add scopes for common queries (e.g., `scopeVisibleTo()`)
- Use casts for enums, dates, and encrypted attributes
- Add relationships in `$relations()` method for IDE support

**Form Requests:**
- One FormRequest per endpoint
- Organize by resource: `Auth/`, `Tool/`, `Category/`, `Tag/`, `Admin/`
- `Update*Request` extends `Store*Request` when rules are similar
- Return translated error messages

**Services:**
- Single responsibility - one service per domain (AuditLogger, ToolCounts, TwoFactorService)
- Inject dependencies via constructor
- Keep services stateless

**Policies:**
- One policy per model
- Use `can()` checks in controllers, never inline queries
- Gate checks via `can('view', $tool)` + `abort_unless(..., 404)`

**Tests:**
- Feature tests in `backend/tests/Feature/`
- Use `backend/tests/TestCase.php` helpers: `statefulHeaders()`, `loginAs()`, `userByEmail()`
- Test every endpoint including forbidden cases
- Use factories for test data
- Test database is separate from development database

**Database:**
- Migrations use `Schema::create()` with explicit foreign keys
- Use `foreignId()->constrained()` for relationships
- Add indexes for frequently queried columns
- Use soft deletes for tools (preserve authorship and audit trail)

#### Frontend (TypeScript/React)

**API calls:**
- ALL API calls go through `frontend/lib/api.ts`
- Never fetch authenticated data server-side
- Use `credentials: 'include'` and CSRF token for mutations
- Handle 401 globally in the API client

**Components:**
- Function components only (no class components)
- Use TypeScript for all props and state
- Keep components small and focused
- Extract reusable logic into custom hooks

**State management:**
- Use React hooks for local state
- Use custom hooks (`useAuthGuard`, `useFetchState`) for common patterns
- No global state library - context for auth only

**Styling:**
- Tailwind 4 (configured in CSS, not `tailwind.config.js`)
- shadcn/ui components in `components/ui/`
- Use `SELECT_CLASS_NAME` and other constants from `lib/constants.ts`

**Error handling:**
- Use `error-layout.tsx` for all error pages
- Use `error-state.tsx` for inline errors
- Show user-friendly messages, log technical details

**TypeScript:**
- No `any` types - use proper types or `unknown`
- Define interfaces for all API responses
- Use strict mode (already configured)

#### Git and commits

**Commit messages:**
- Format: `T<n>: <short description>` (e.g., `T7: tool CRUD API`)
- One commit per task from `PLAN.md`
- Update `README.md` and `.env.example` in the same commit if setup changed

**Branch naming:**
- No feature branches - commit directly to main
- Task-based workflow from `PLAN.md`

### Documentation standards

**Code comments:**
- Write comments in English
- Explain WHY, not WHAT (code shows what)
- Add comments for complex business logic
- Document any non-obvious decisions

**API documentation:**
- All endpoints documented in `README.md` under "API reference"
- FormRequests serve as inline documentation for validation rules
- Use PHPDoc for complex service methods

**README updates:**
- Update when adding/removing dependencies
- Update when changing environment variables
- Update when changing setup or installation steps
- Update when adding new API endpoints

### Security conventions

**Never:**
- Log or return passwords, 2FA codes, secrets, or recovery codes
- Store tokens in localStorage (use cookies)
- Render raw HTML from user input
- Accept `status`, `role_id`, `is_active`, or `created_by` from input outside admin endpoints
- Skip authorization checks in controllers

**Always:**
- Enforce permissions in Laravel (Policies/middleware), not just UI
- Use `visibleTo(user)` scope for all tool queries
- Hash passwords and 2FA secrets
- Encrypt 2FA secrets and recovery codes in database
- Validate all input with FormRequests
- Use HTTPS in production (HTTP only for localhost)

### Version-specific notes

**Laravel 13:**
- No `app/Http/Kernel.php` - middleware registered in `bootstrap/app.php`
- Cached objects not unserialized by default - add models to `config/cache.php` allowlist
- Use `install:api` for Sanctum setup

**Next.js 16:**
- App Router (not Pages Router)
- Uses `proxy.ts` instead of `middleware.ts` (not needed in this project)
- Client-side data fetching only for authenticated data

**Tailwind 4:**
- Configured in CSS with `@import "tailwindcss"`
- No `tailwind.config.js` file
- Use `@apply` directive sparingly

**MySQL 8.4:**
- Use `utf8mb4` charset for full Unicode support
- JSON columns supported natively
- CTEs and window functions available

## Initial prompts for starting a development agent

Use one of these prompts when starting a new agent session to continue work on this project.

### Prompt 1: Continue the plan from where it stopped

```
You are working on the AI Tools Hub project in this repository.

Read AGENTS.md for the operating rules (stack, conventions, security rules, commands)
and PLAN.md for the full plan and task list.

Find the first task in PLAN.md whose "Done when" check is not yet satisfied, respecting
the "Depends on" order. Implement only that task, then run the full check defined in
AGENTS.md (Commands). Commit with a message in the form "T<n>: <short description>".
Stop if a check fails twice and report what you tried. Do not modify PLAN.md decisions.
```

### Prompt 2: Review and validate an existing change

```
Read AGENTS.md and review the uncommitted changes (git status and git diff) in this
repository against the relevant section of PLAN.md.

Check specifically:
- Permissions are enforced in Laravel (Policies/middleware), not only in the UI.
- Every tool query goes through the visibleTo(user) scope.
- No secrets (passwords, 2FA codes, recovery codes) are logged or returned.
- No tokens in localStorage; no raw HTML in rendered markdown.
- Validation uses FormRequests; output uses API Resources; controllers are thin.
- Every new endpoint has a feature test, including the forbidden case.
- README.md and .env.example are updated in the same commit if setup or env vars changed.

Run the full check (tests, lint, typecheck, build) and report any violations or gaps.
```

### Prompt 3: Fix failing tests / checks

```
The project checks are failing. Run the full check defined in AGENTS.md (Commands) inside
the containers to see the current state.

Read AGENTS.md for conventions and version traps (Laravel middleware registration in
bootstrap/app.php, Tailwind 4 CSS config, Next.js 16). Fix the failures without changing
plan decisions in PLAN.md and without weakening tests or security rules. Re-run the
checks until they all pass, then show the passing output.
```