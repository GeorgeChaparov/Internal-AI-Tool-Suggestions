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
- AI Tools Hub offers 2FA by email, Telegram or Google Authenticator, opt-in by default so seeded accounts can log in.
- AI Tools Hub links Telegram by polling getUpdates, because a local setup has no public webhook.
- AI Tools Hub uses Redis to cache categories and tool counts, and keeps an audit log of who did what.
- AI Tools Hub sends 2FA codes without a queue worker, so login does not depend on one.
- AI Tools Hub uses Mailpit instead of Mailhog, because Mailhog is no longer maintained.
- AI Tools Hub has a Bulgarian user interface and English code.
- The status of AI Tools Hub is planned, with implementation not yet started.
