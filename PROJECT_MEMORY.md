Retain this as project memory for AI Tools Hub.

- AI Tools Hub is a course task: an internal platform where company teams share, categorize and recommend AI tools.
- AI Tools Hub also aims to show backend, frontend, security, UX and strategic use of AI as a coding assistant.
- The AI Tools Hub task was given as daily assignments, and the user chose to implement them as one continuous project.
- AI Tools Hub uses Laravel 13 with MySQL for the backend and Next.js 16 for the frontend.
- AI Tools Hub runs with Docker Compose, and the file must be named compose.yaml.
- AI Tools Hub is served from a single origin through Nginx and uses Sanctum cookie auth, to avoid CORS and tokens in localStorage.
- AI Tools Hub roles are owner, backend, frontend, qa, designer, pm and data_scientist, and owner is the admin.
- In AI Tools Hub, any logged-in user can add tools, and only the author or the owner can edit or delete them.
- In AI Tools Hub, new tools wait for owner approval, and a non-owner edit sends an approved tool back to review.
- AI Tools Hub offers 2FA by email or Google Authenticator (TOTP), opt-in per user, so seeded accounts can log in.
- AI Tools Hub can require 2FA for every user via the TWO_FACTOR_REQUIRED env variable (config two_factor.required, default false), enforced by the EnsureTwoFactorConfigured middleware.
- AI Tools Hub uses Redis to cache categories and tool counts, and keeps an audit log of who did what.
- AI Tools Hub sends 2FA codes without a queue worker, so login does not depend on one.
- AI Tools Hub uses Mailpit instead of Mailhog, because Mailhog is no longer maintained.
- AI Tools Hub has an English user interface and English code.
- AI Tools Hub shares frontend utilities (hooks/use-auth-guard.ts, hooks/use-fetch-state.ts, lib/constants.ts and the components error-layout, error-state, empty-state, loading, pagination-controls, retry-button, admin sub-nav and owner-only notice) and backend code (app/Http/Controllers/Concerns/InteractsWithToolQueries.php, tests/TestCase.php helpers).
- The status of AI Tools Hub is implemented: the Docker stack, migrations, seeders, tests and the full UI are in place.