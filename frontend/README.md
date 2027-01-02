# Frontend — Next.js UI

Next.js 16 (App Router, TypeScript) frontend for the AI Tools Hub, styled with Tailwind 4 and shadcn/ui. It talks to the Laravel API client-side through `lib/api.ts` (Sanctum cookie auth, no tokens in localStorage) and ships the styled error pages under `app/error/` plus `app/not-found.tsx` for unknown routes.

## Running

This component runs inside the Docker Compose stack defined in the repository root (the `node` service, image: `docker/node/Dockerfile`); it is not started standalone. From the repository root:

```
docker compose up -d --build
```

Open http://localhost:8080 — nginx proxies `/api` and `/sanctum` to Laravel and everything else to this app on port 3000 inside the Docker network. The app expects that nginx origin, so API calls fail if you run `npm run dev` on the host without the backend behind it.

## Checks

```
docker compose exec node npm run lint
docker compose exec node npx tsc --noEmit
docker compose exec node npm run build
```

Run from the repository root, inside the containers. See the root `README.md` for setup and seeded accounts, and `AGENTS.md` for operating rules.