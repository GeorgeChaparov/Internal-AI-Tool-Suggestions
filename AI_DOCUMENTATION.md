# AI Documentation

This document describes how AI agents are used in this project and provides starting prompts for continuing development with an AI agent.

## AI agents

### How AI is used in this project

The project was built with an AI coding assistant (Kilo) working task by task from a written plan. The assistant implements features, writes tests and runs the checks; a human reviews decisions, approves scope and tests everything in the browser.

Two files in the repository root are the shared context for the assistant and must stay up to date:

- **`AGENTS.md`** — the agent's operating rules: stack, target file structure, URLs, commands, coding conventions, security rules, version traps and how to solve problems. Read it first before making changes.
- **`PLAN.md`** — the full plan: decisions (data model, permissions, API), the task list with dependencies, and the "Done when" acceptance criteria for each task.

### Agent workflow rules

- Work on one task from `PLAN.md` at a time, respecting its "Depends on" entries.
- A task is finished only when its "Done when" check passes; show the output.
- Make one commit per task with a message in the form `T7: tool CRUD API`.
- Do not change a decision in `PLAN.md` on your own — ask first.
- Ask before adding a dependency the plan does not name.
- Tasks marked "review with the planner": stop after the task and wait for review.
- Run the full check (tests, lint, typecheck, build) inside the containers after every change:

  ```
  docker compose exec php php artisan test
  docker compose exec node npm run lint
  docker compose exec node npx tsc --noEmit
  docker compose exec node npm run build
  ```

- Security rules are non-negotiable: permissions enforced in Laravel (not just hidden buttons), every tool query through the `visibleTo(user)` scope, no secrets in logs or responses, no tokens in localStorage, 2FA not bypassable.

## Initial prompts for starting a development agent

Use one of these prompts when starting a new agent session to continue work on this project.

### Prompt 1: Continue the plan from where it stopped

```
You are working on the AI Tools Hub project in this repository.

Read AGENTS.md for the operating rules (stack, conventions, security rules, commands)
and PLAN.md for the full plan and task list.

Find the first task in PLAN.md whose "Done when" check is not yet satisfied, respecting
the "Depends on" order. Implement only that task, then run the full check:
  docker compose exec php php artisan test
  docker compose exec node npm run lint
  docker compose exec node npx tsc --noEmit
  docker compose exec node npm run build
Commit with a message in the form "T<n>: <short description>". Stop if a check fails
twice and report what you tried. Do not modify PLAN.md decisions.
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
The project checks are failing. Run them inside the containers to see the current state:
  docker compose exec php php artisan test
  docker compose exec node npm run lint
  docker compose exec node npx tsc --noEmit
  docker compose exec node npm run build

Read AGENTS.md for conventions and version traps (Laravel middleware registration in
bootstrap/app.php, Tailwind 4 CSS config, Next.js 16). Fix the failures without changing
plan decisions in PLAN.md and without weakening tests or security rules. Re-run the
checks until they all pass, then show the passing output.
```