# TUCF — Career Development Platform

[![CI](https://github.com/VIJAYAKRISHNANJ/TUCF/actions/workflows/ci.yml/badge.svg)](https://github.com/VIJAYAKRISHNANJ/TUCF/actions/workflows/ci.yml)

TUCF helps job seekers in one place:

- **Find jobs.** Search jobs across India (Adzuna), and save and track the ones you apply to.
- **Resumes.** Build a resume with a live preview, then export it as a PDF.
- **ATS check.** See how well your resume matches a job ad, with matched and missing keywords.
- **Portfolio.** Publish a public portfolio page at `/p/your-name`, with a view counter.
- **Career roadmaps.** Follow a roadmap step by step, with your progress on the dashboard.
- **Plans.** Free, Starter and Pro, paid through Razorpay (test mode).

It was built in 30 phases, each with Build, Learn and Test steps: see [ROADMAP.md](ROADMAP.md) and the [learning notes](notes/).

## Screenshots

| Dashboard | Job search | Resume editor |
|---|---|---|
| ![Dashboard](docs/screenshots/6-dashboard-pro.png) | ![Job search](docs/screenshots/2-job-search.png) | ![Resume editor](docs/screenshots/3-resume-editor.png) |

| ATS check | Plans |
|---|---|
| ![ATS result](docs/screenshots/4-ats-result.png) | ![Plans](docs/screenshots/5-plans-after-upgrade.png) |

The browser test saves these pictures (`SCREENSHOTS=1 npx playwright test` in `Frontend/`).

## How it fits together

```mermaid
flowchart LR
  B[Browser] -->|pages| W[Web app<br/>React + Vite<br/>nginx in Docker]
  W -->|/api/*| A[API<br/>NestJS]
  A -->|Prisma| D[(PostgreSQL 17)]
  A -->|job search| Z[Adzuna API]
  A -->|orders| R[Razorpay]
  R -->|signed webhook| A
  B -->|pays in| C[Razorpay Checkout]
```

- **Web app** (`Frontend/`): React 18, React Router, Tailwind CSS. It calls the API under the same address at `/api`. In development Vite forwards those calls; in Docker, nginx does.
- **API** (`Backend/`): NestJS 11 with Prisma 7. JWT login. Every paid route is checked by one plan rule, `@RequirePlan`. API docs at `/api` (Swagger).
- **Database:** PostgreSQL 17. Every schema change is a migration in `Backend/prisma/migrations`. The roadmap templates come from a seed.
- **Payments:** a plan changes only after a signature the API checks: the webhook's HMAC, or Checkout's. A repeated confirmation changes nothing.

| Layer | Main tools |
|---|---|
| API | NestJS 11, Prisma 7 (pg adapter), passport-jwt, class-validator, helmet, @nestjs/throttler, pdfkit, pdfjs-dist |
| Web | React 18, Vite 5, Tailwind 3, React Router 7, axios, lucide-react |
| Tests | Jest + Supertest (API), Vitest + Testing Library (web), Playwright (whole app in a browser) |
| Delivery | Docker, docker compose, nginx, GitHub Actions |

## Run it on your computer

You need **Node.js 22 or newer**, **Git** and **Docker Desktop** (running).

### 1. Get the code and settings

```bash
git clone https://github.com/VIJAYAKRISHNANJ/TUCF.git
cd TUCF
cp .env.example .env                   # set POSTGRES_PASSWORD to any password
cp Backend/.env.example Backend/.env   # see "Settings" below
```

In `Backend/.env`, make two changes:
- Set `DATABASE_URL` to `postgresql://tucf:<the same password>@localhost:5433/tucf`.
- Set `JWT_SECRET` to a long random string. Generate one with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 2. Start the database

```bash
docker compose up -d                   # PostgreSQL on localhost:5433
```

### 3. Start the API

```bash
cd Backend
npm install
npx prisma migrate deploy              # create the tables
npx prisma db seed                     # roadmap templates
npm run start:dev                      # http://localhost:3000, docs at /api
```

### 4. Start the web app (a second terminal)

```bash
cd Frontend
npm install
npm run dev                            # http://localhost:5173
```

Open http://localhost:5173 and sign up. New accounts get a 2-day Starter trial.

**Without API keys** most of the app works. Two parts don't:
- **Job search** answers "not configured" until you add Adzuna keys (free at https://developer.adzuna.com).
- **Buying a plan** says "Payments are not set up yet" until you add Razorpay **test** keys (https://dashboard.razorpay.com → Test Mode → API Keys).

### Or: the whole app in Docker

```bash
docker compose --profile app up -d --build    # then open http://localhost:8080
```

This builds the API and web images. The API applies migrations and the seed when it starts, and nginx serves the web app and forwards `/api`. It reads `.env` and `Backend/.env` too.

## Settings (`Backend/.env`)

| Name | Needed | What it is |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `JWT_SECRET` | yes | At least 32 characters; the API refuses to start otherwise |
| `ADZUNA_APP_ID`, `ADZUNA_API_KEY` | for job search | Adzuna API keys |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | for payments | Razorpay **test** keys (`rzp_test_…`); live keys are refused unless `PAYMENTS_LIVE=true` |
| `PLAN_PRICE_STARTER_PAISE`, `PLAN_PRICE_PRO_PAISE` | no | Prices in paise (defaults ₹199 and ₹499) |
| `CORS_ORIGINS` | no | Sites allowed to call the API (default `http://localhost:5173`) |
| `APP_URL` | no | Web app address, used in password reset links |
| `TRUST_PROXY` | behind a proxy | `1` when nginx or a load balancer is in front |
| `LOG_LEVEL`, `LOG_FORMAT` | no | `debug` for more detail; `json` for one JSON object per line |
| `PORT`, `SWAGGER` | no | API port (3000); `SWAGGER=true` keeps `/api` docs on in production |

Every setting is explained in [Backend/.env.example](Backend/.env.example). `.env` files are never committed.

## Tests

| What | Where | Command |
|---|---|---|
| API unit tests | `Backend/src/**/*.spec.ts` | `cd Backend && npm test` |
| API end-to-end tests (real HTTP, real database) | `Backend/test/` | `npm run test:e2e` |
| Web component tests | `Frontend/src/**/*.test.tsx` | `cd Frontend && npm test` |
| The whole journey in a browser | `Frontend/e2e/` | `cd Frontend && npm run e2e` |

- **The API e2e tests and the browser test** use a separate `tucf_test` database, which they empty first. They refuse to run on any database whose name doesn't end in `_test`. Create it once:

```bash
docker exec tucf-postgres psql -U tucf -d postgres -c "CREATE DATABASE tucf_test;"
```

  Then copy `Backend/.env.test.example` to `Backend/.env.test`.

- **The browser test** goes through sign-up, job search, saving a job, building a resume and exporting the PDF, the ATS check, and an upgrade with a test payment. It starts the API and the web app itself. Locally it uses Microsoft Edge (`channel: 'msedge'`); on another browser, run `npx playwright install chromium` and remove that line.

[GitHub Actions](.github/workflows/ci.yml) runs lint, all of these tests and both builds on every push.

## Project layout

```
TUCF/
├── Backend/            NestJS API
│   ├── src/            one folder per feature: auth, jobs, resume, ats, portfolio, roadmap, payments…
│   ├── prisma/         schema, migrations, seed
│   └── test/           API end-to-end tests
├── Frontend/           React web app
│   ├── src/pages/      one file per page
│   └── e2e/            Playwright browser test
├── docs/               deployment guide, screenshots
├── notes/              what each phase built, with questions to answer
├── docker-compose.yml  database (and the whole app with --profile app)
└── ROADMAP.md          the 30 phases and their results
```

## Deploying

See [docs/DEPLOY.md](docs/DEPLOY.md): one server with Docker, HTTPS, secrets kept on the server, and migrations on each release.

## Security in short

- **Data in the database:** passwords are hashed with bcrypt, and reset links are stored only as hashes and work once.
- **Tokens:** a login token carries only the user id and a version. A password reset logs out every device.
- **Server checks:** paid features are checked on every request, and payments by signature.
- **Responses:** helmet headers, CORS from settings, rate limits on login and password reset, and one error format that never shows internal details.
- **Logs:** no request bodies, query strings or search words.

`npm audit` findings that remain, and why, are listed in [notes/phase-26.md](notes/phase-26.md).
