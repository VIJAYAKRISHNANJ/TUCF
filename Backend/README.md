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
| jobs | `GET /jobs/search`, saved / applied jobs | Working (Adzuna API) |
| subscription | `/subscription/upgrade`, `/subscription/status` | Working (no payment yet) |
| dashboard | `GET /dashboard` | Placeholder data |
| resume, ats, portfolio, roadmap | — | Stubs |
