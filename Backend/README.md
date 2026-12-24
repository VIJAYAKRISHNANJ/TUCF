# TUCF Backend

NestJS API for the TUCF career platform.

## Setup

Start the database first from the project root: `docker compose up -d` (PostgreSQL on port 5433).

```bash
cp .env.example .env    # fill in DATABASE_URL, JWT_SECRET, ADZUNA_APP_ID, ADZUNA_API_KEY
npm install
npx prisma migrate deploy
npm run start:dev
```

Swagger docs: http://localhost:3000/api

## Tests

Unit tests (`npm test`) need nothing running. End-to-end tests (`npm run test:e2e`) use a **separate `tucf_test` database** that they empty before every run, so your development data is never touched. Set it up once:

```bash
docker exec tucf-postgres psql -U tucf -d postgres -c "CREATE DATABASE tucf_test;"
cp .env.test.example .env.test    # same password as .env, database tucf_test
```

The test setup refuses to run on any database whose name does not end in `_test`.

## Scripts

| Command | What it does |
|---|---|
| `npm run start:dev` | Run with auto-reload |
| `npm run build` | Compile to `dist/` |
| `npm test` | Unit tests |
| `npm run test:e2e` | End-to-end tests |
| `npm run test:cov` | Test coverage |
| `npm run lint` | Lint and auto-fix |

## Modules

| Module | Routes | Status |
|---|---|---|
| auth | `POST /auth/register`, `POST /auth/login` (5 per minute), `GET /auth/me` | Working |
| jobs | `GET /jobs/search` (public), `POST /jobs/save`, `GET /jobs/saved`, `DELETE /jobs/saved/:jobId`, `POST /jobs/apply`, `GET /jobs/applied` | Working (Adzuna API; needs keys) |
| health | `GET /health` | Database check for monitors and Docker; 200 or 503 |
| subscription | `GET /subscription/status` | Plan, trial and end date (read-only) |
| payments | `GET /payments/prices`, `POST /payments/order`, `POST /payments/verify`, `POST /payments/webhook` | Razorpay test mode; plan changes only after a verified signature |
| dashboard | `GET /dashboard` (any logged-in user) | Placeholder data |
| resumes | `GET/POST /resumes`, `GET/PATCH/DELETE /resumes/:id`, `GET /resumes/:id/pdf` (Starter+) | Working (limits: Free 1, Starter 3, Pro unlimited) |
| ats | `POST /ats/analyze` (multipart: `resume` PDF ≤ 2 MB, `jobDescription`), `GET /ats/results` | Weighted keyword score with synonyms; Pro adds similar-word credit; results saved; Starter+ to analyze |
| portfolio | `GET/PUT/DELETE /portfolio`, `GET /portfolio/public/:slug` | One public page per user; save is Starter+; public view needs no login and counts views |
| roadmap | `GET /roadmaps`, `GET /roadmaps/:slug`, `POST/DELETE /roadmaps/:slug/start`, `PUT /roadmaps/:slug/steps/:stepId` | Seeded templates (`npx prisma db seed`); Starter 1 active, Pro unlimited |

**Plans:** `getEffectivePlan()` in `src/common/plans.ts` is the only place that decides a user's plan. A new user gets a 2-day trial that counts as STARTER. Mark a paid route with `@RequirePlan('STARTER')` or `@RequirePlan('PRO')`: no token gives 401, a lower plan gives 403.
