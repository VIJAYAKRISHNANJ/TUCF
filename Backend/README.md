# TUCF Backend

NestJS API for the TUCF career platform.

## Setup

```bash
cp .env.example .env    # fill in DATABASE_URL, JWT_SECRET, ADZUNA_APP_ID, ADZUNA_API_KEY
npm install
npx prisma migrate dev
npm run start:dev
```

Swagger docs: http://localhost:3000/api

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
| auth | `POST /auth/register`, `POST /auth/login` | Working |
| jobs | `GET /jobs/search`, saved / applied jobs | Working (Adzuna API) |
| subscription | `/subscription/upgrade`, `/subscription/status` | Working (no payment yet) |
| dashboard | `GET /dashboard` | Placeholder data |
| resume, ats, portfolio, roadmap | — | Stubs |
