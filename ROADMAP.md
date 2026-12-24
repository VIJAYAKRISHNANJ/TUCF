# TUCF — 30-Phase Roadmap

Career development platform: **NestJS + Prisma + PostgreSQL** backend, **React + Vite + Tailwind** frontend.

## How every phase works

Each phase follows the same loop. Don't start the next phase until every Test box is ticked.

1. **Build:** write the code for the phase.
2. **Learn:** study the concepts the phase uses, and write 3–5 lines of notes in `notes/phase-XX.md` in your own words.
3. **Test:** run the checks listed. A phase is done only when they all pass.
4. **Commit:** `git add . && git commit -m "Phase XX: <title>" && git push`.

Status key: `[ ]` not started · `[~]` in progress · `[x]` done

| Part | Phases | Goal |
|---|---|---|
| A. Foundation | 1–6 | Repo, database and backend running, with tests in place |
| B. Auth & access | 7–8 | Secure login and correct plan rules |
| C. Jobs | 9–11 | Reliable job search, saved jobs and applied jobs |
| D. Frontend | 12–17 | Working React app connected to the backend |
| E. Features | 18–24 | Resume, ATS, portfolio, roadmap |
| F. Production | 25–30 | Payments, security, CI, deployment, final E2E |

---

## Part A — Foundation

### Phase 1 — Repository setup `[x]`
- **Build:** Copy `Backend/` and `Frontend/` from the zip into this folder. Add a `.gitignore` covering `node_modules/`, `dist/`, `.env` and `coverage/`. Add `Backend/.env.example` listing `DATABASE_URL`, `JWT_SECRET`, `ADZUNA_APP_ID` and `ADZUNA_API_KEY`, with no real values. Replace the default NestJS README with a short project README.
- **Learn:** git basics (init, add, commit, push, branches), what `.gitignore` does, and why secrets never go into git.
- **Test:**
  - [x] `git status` is clean after the commit
  - [x] `git ls-files | grep -E "\.env$|node_modules"` prints nothing
  - [x] The code is visible on GitHub

### Phase 2 — Database up `[x]`
- **Build:** Run PostgreSQL 17 in Docker (`docker compose up -d`, host port **5433**, because a Windows-installed PostgreSQL already uses 5432). Set `DATABASE_URL` in `Backend/.env`, add `dotenv` (Prisma's config needs it), and apply the 6 migrations with `npx prisma migrate deploy`.
- **Learn:** Docker images, containers and volumes; relational tables, primary and foreign keys; what a migration is; the Prisma schema syntax. Questions are in `notes/phase-02.md`.
- **Test:**
  - [x] `npx prisma migrate status` reports the database is up to date
  - [x] The `User`, `SavedJob` and `AppliedJob` tables exist (`\dt` in psql, or `npx prisma studio`)
  - [x] `npx prisma migrate diff` finds no difference between the database and `schema.prisma`

### Phase 3 — Backend runs `[x]`
- **Build:** `npm install`, set a long random `JWT_SECRET`, then `npm run start:dev`. Fixed the 2 failing auth specs (they now use mock `PrismaService`, `JwtService` and `AuthService`) and the `start:prod` path (`dist/src/main`, because `prisma/` outside `src/` shifts the build output).
- **Learn:** NestJS building blocks (modules, controllers, providers), dependency injection, and the request lifecycle. Questions are in `notes/phase-03.md`.
- **Test:**
  - [x] `GET http://localhost:3000/` responds (200)
  - [x] Swagger opens at `http://localhost:3000/api` (18 routes)
  - [x] Register → login → token works; wrong password and missing token return 401
  - [x] `npm test`: 13 of 13 pass; `npm run test:e2e`: 1 of 1 passes
  - [x] `npm run start:prod` starts the built app

### Phase 4 — One shared Prisma connection `[x]`
- **Build:** `PrismaService` was listed as a provider in 4 modules (App, Auth, Jobs, Subscription), each with its own connection pool. Created a global `prisma/prisma.module.ts`, removed the 4 duplicates, and made `PrismaService` close its pool on shutdown.
- **Learn:** singleton providers, `@Global()` modules, database connection pools. Questions are in `notes/phase-04.md`.
- **Test:**
  - [x] The app boots with no errors
  - [x] `grep -rn "providers:.*PrismaService" src prisma` matches only `PrismaModule`
  - [x] New test `src/prisma-module.spec.ts` proves Jobs and Subscription share one instance (and fails if a duplicate is added back)
  - [x] `npm test`: 14 of 14 pass; `npm run test:e2e`: 1 of 1 passes
  - [x] Database connections after using auth, jobs and subscription endpoints: **3 before → 1 after**

### Phase 5 — Input validation `[x]`
- **Build:** Added `class-validator` and `class-transformer`. A global `ValidationPipe` (`whitelist`, `transform`) is registered with `APP_PIPE` in `app.module.ts`, so tests use it too. Rules on `RegisterDto` (name required, valid email, password 8–72 characters), `LoginDto`, `ApplyJobDto` and `UpgradeSubscriptionDto` (STARTER or PRO, any case); text fields are trimmed. Restored NestJS's `.prettierrc`, which the zip was missing (lint problems ~400 → 79, the rest are older code).
- **Learn:** DTOs, pipes, mass assignment, and why the server must never trust client input. Questions are in `notes/phase-05.md`.
- **Test:**
  - [x] Registering with a bad email returns 400 with a clear message
  - [x] Extra unknown fields in a request body are stripped (`role: "PRO"` at sign-up still gives a FREE user)
  - [x] `npm test`: 26 of 26 pass (12 new DTO tests); `npm run test:e2e`: 9 of 9 pass (8 new)

### Phase 6 — Testing foundation `[x]`
- **Build:** Separate `tucf_test` database (`.env.test`, loaded when `NODE_ENV=test`). `test/global-setup.ts` migrates and empties it before every e2e run, and refuses any database not named `*_test`. 7 `AuthService` unit tests with Prisma mocked; e2e auth journey (register → duplicate 409 → login → protected route).
- **Learn:** unit vs integration vs e2e tests, mocking, the Arrange–Act–Assert pattern. Questions are in `notes/phase-06.md`.
- **Test:**
  - [x] `npm test` is green (31 of 31)
  - [x] `npm run test:e2e` is green (20 of 20) and writes only to `tucf_test`
  - [x] `npm run test:cov` shows `auth.service.ts` at 100% of lines
  - [x] The wipe guard refuses `tucf`, `tucf_testing` and `production` (unit-tested)

## Part B — Auth & access

### Phase 7 — Auth hardening `[x]`
- **Build:** Added `GET /auth/me`. Emails are lower-cased at sign-up and login (`@ToLowerCase()`), plus a migration that lower-cases existing ones. Wrong email and wrong password already shared one error. `@nestjs/throttler` limits login to 5 attempts per minute per address. Typed `req.user` (`AuthenticatedUser`) and the JWT payload.
- **Learn:** how a JWT is structured (header, payload, signature), bcrypt salting, brute-force protection. Questions are in `notes/phase-07.md`.
- **Test:**
  - [x] An e2e test of register → login → `/auth/me` returns the user without the password
  - [x] An expired, tampered (payload or signature) or deleted-user token returns 401
  - [x] The 6th login attempt in a minute returns 429, even with the right password
  - [x] `Case.User@Test.LOCAL` signs up as lower case, logs in in any case, and can't register twice
  - [x] `npm test`: 31 of 31; `npm run test:e2e`: 29 of 29

### Phase 8 — Plans and guards fixed `[x]`
- **Build:** One rule, `getEffectivePlan()` in `src/common/plans.ts`: STARTER or PRO with a future end date keep their plan; FREE with a future end date is a trial and counts as STARTER; anything else is FREE. `@RequirePlan('STARTER')` (metadata + `JwtAuthGuard` + `PlanGuard`, read with `Reflector`) now protects `/ats/analyze`, `/resume/export`, `/portfolio/generate` and `/roadmap/generate`. The dashboard needs only a login (Free gets basic counts). Removed `SubscriptionGuard` and the inline check in `ResumeController`. `/subscription/status` and `/dashboard` also return `plan` and `isTrial`.
- **Learn:** custom decorators, guard metadata (`Reflector`), keeping business rules in one place. Questions are in `notes/phase-08.md`.
- **Test:**
  - [x] Unit tests for the guard cover a trial user (allowed for STARTER, 403 for PRO), an expired trial (403), FREE (403), STARTER, PRO and expired PRO (403)
  - [x] E2E: a new user opens the dashboard (200) and all 4 paid routes (201); after the trial ends the dashboard still works and the paid routes give 403; upgrading brings them back; no token gives 401
  - [x] `npm test`: 54 of 54; `npm run test:e2e`: 45 of 45; whole-project lint 79 → 39 problems

## Part C — Jobs

### Phase 9 — Job search solid `[x]`
- **Build:** `AdzunaService` rewritten: `ADZUNA_COUNTRY`, `ADZUNA_RESULTS_PER_PAGE` and `ADZUNA_TIMEOUT_MS` come from `.env` through `ConfigService`. Nest's `Logger` replaces `console.log`. Errors are mapped: Adzuna 401/403 → 503, 429 → 429, timeout → 503, others → 502, missing keys → 503. Removed `GET /jobs/debug`. `GET /jobs/search` validates its query with `SearchJobsDto` (`q` required, `page` 1–100).
- **Learn:** calling external APIs, timeouts, error mapping, environment-based configuration. Questions are in `notes/phase-09.md`.
- **Test:**
  - [x] Unit tests for `AdzunaService` with axios mocked cover success, settings, 401, 429, timeout, other failures, missing keys and the empty-results fallback (11 tests)
  - [x] E2E with a fake Adzuna: results mapped, `q` required, bad pages 400, `/jobs/debug` 404
  - [ ] A real search for `react developer` in `chennai` returns jobs — waiting for Adzuna keys in `Backend/.env`

### Phase 10 — Saved and applied jobs, done right `[x]`
- **Build:** Migration `20261223120000_unique_saved_applied_jobs`: removes existing duplicates, adds `@@unique([userId, jobId])` to `SavedJob` and `AppliedJob`, adds `location`, `redirectUrl` and `SavedJob.savedAt`, and cascades deletes from `User`. Prisma `P2002` → 409. Added `DELETE /jobs/saved/:jobId` (own rows only, 404 otherwise). `SaveJobDto` / `ApplyJobDto` replace `job: any`; `redirectUrl` must be an http(s) link.
- **Learn:** composite unique constraints, migrating tables that already contain data, Prisma error codes (P2002). Questions are in `notes/phase-10.md`.
- **Test:**
  - [x] Saving or applying to the same job twice returns 409 and leaves one row
  - [x] A user can't see or delete another user's saved jobs (404, and the row stays)
  - [x] `npm test`: 65 of 65; `npm run test:e2e`: 59 of 59

### Phase 11 — Caching and rate limits `[x]`
- **Build:** `@nestjs/cache-manager` 3 (the Nest 11 line; 12 is ESM-only) caches `JobsService.search` answers for 10 minutes; key = query + place + page, lower-cased; failures aren't cached. `ThrottlerModule` moved to `AppModule` with a global `ThrottlerGuard` (100 per minute, from `THROTTLE_LIMIT` / `THROTTLE_TTL_MS`); login keeps 5 per minute. Fixed the last lint warning, so `npm run lint` is clean.
- **Learn:** caching strategies, time-to-live (TTL), protecting your API quota. Questions are in `notes/phase-11.md`.
- **Test:**
  - [x] Repeating a search doesn't call Adzuna again: 6 unit tests (same search, letter case, other page/place/query, 10-minute TTL, expiry, failures not cached) and 1 e2e test
  - [x] The 101st request in a minute returns 429 with `Retry-After`; other routes keep their own count
  - [x] `npm test`: 71 of 71; `npm run test:e2e`: 62 of 62; lint clean

## Part D — Frontend

### Phase 12 — Frontend skeleton `[x]`
- **Build:** New `src/`: `main.tsx` (BrowserRouter), `App.tsx` (routes: home, login, register, jobs, dashboard, 404), `Layout` + `Navbar` + `ThemeToggle`, `lib/theme.ts` + `useTheme` (same rule as the script in `index.html`), `lib/api.ts` (axios, base `/api`). The Vite proxy now sends only `/api/*` to port 3000 and strips the prefix, so reloading a page like `/jobs` no longer hits the API. Removed the `server` / `dev:full` scripts and the packages only `server/` used (express, cors, multer, pdf-parse, pdfkit, @huggingface/transformers, concurrently, kill-port). `build` now type-checks first. Added `.claude/launch.json` to start both apps.
- **Learn:** React components, props, JSX, Vite, Tailwind utility classes. Questions are in `notes/phase-12.md`.
- **Test:**
  - [x] `npm run dev` opens at http://localhost:5173 and the home page shows "API: online" through the proxy
  - [x] `npm run build` and `npm run lint` pass
  - [x] The theme toggle survives a page reload (switched to light, reloaded on `/jobs`: still light, `localStorage.theme = light`)

### Phase 13 — Login and register UI `[x]`
- **Build:** `lib/api.ts` interceptors add `Authorization: Bearer` and, on a 401 for a request that carried a token, clear it and fire a logout event. `AuthContext` (+ `useAuth`) loads the user with `GET /auth/me`, and exposes `login`, `register` (then logs in), `logout` and `refreshUser`. `ProtectedRoute` sends visitors to `/login` and back after. Login and Register pages with the API's rules checked first, and clear messages for 401, 409 and 429. The navbar shows the user's name and Log out. Token in `localStorage` (trade-offs in the notes).
- **Learn:** `useState`, `useEffect`, Context, controlled forms, where to store tokens and the risks of each option. Questions are in `notes/phase-13.md`.
- **Test:**
  - [x] Vitest + React Testing Library: the login form shows errors without calling the API, sends the typed values, saves the token, and shows messages for 401 and 429; the API client adds the header and logs out on 401 only (9 tests)
  - [x] Manual: register → lands on the dashboard → reload stays logged in → log out → `/dashboard` goes to `/login`

### Phase 14 — Job search UI `[x]`
- **Build:** `/jobs` page: keyword + city inputs, `JobCard` results with the employer link, Previous/Next using `hasMore`, and loading (skeleton), empty, error and "no jobs in that city, showing all of India" states. `useJobSearch` cancels stale requests with `AbortController`. The search is kept in the URL. Searching runs on submit (not on every key), to save Adzuna quota.
- **Learn:** fetching data in React, debouncing input, handling async UI states. Questions are in `notes/phase-14.md`.
- **Test:**
  - [x] Component tests with the API mocked cover idle, keyword required, loading → results, empty, 503 error, the city fallback note, and paging (7 tests; 16 frontend tests in all)
  - [ ] Manual: page 2 loads different jobs — waits for Adzuna keys (checked in the browser: the 503 state shows a friendly message)

### Phase 15 — Saved and applied jobs UI `[x]`
- **Build:** `MyJobsContext` loads `/jobs/saved` and `/jobs/applied` once after login and offers `save`, `unsave` and `apply` with optimistic updates and rollback. 409 → a friendly note. `JobActions` (Save/Saved, Apply/Applied; Apply opens the employer page and records it) on every card. `/saved` and `/applied` pages, protected, with empty states. Navbar links; the navbar scrolls sideways on narrow screens.
- **Learn:** optimistic UI updates, sharing state between pages. Questions are in `notes/phase-15.md`.
- **Test:**
  - [x] Saving shows immediately and is still there after a reload (component test with a never-answering API; in the browser: saved, reloaded `/saved`, unsaved, reloaded — gone)
  - [x] Saving the same job twice shows a friendly message (409 test); a failed save is undone; Apply → Applied (6 tests; 22 frontend tests in all)

### Phase 16 — Plans UI `[x]`
- **Build:** `SubscriptionContext` (GET `/subscription/status`, `refresh`, test `upgrade`). `/pricing` with the FRD plan table, your plan or trial marked, upgrade buttons (no downgrade from Pro). `PlanBadge` in the navbar with days left. `FeatureGate` + `UpgradeRequired` lock the paid tools; `/ats`, `/portfolio` and `/roadmaps` are gated placeholders until their phases.
- **Learn:** conditional rendering, feature gating on the client vs the server. Questions are in `notes/phase-16.md`.
- **Test:**
  - [x] A FREE user sees locked features; a trial user gets Starter features but not Pro (component tests; in the browser: trial ended → `/ats` shows Upgrade required)
  - [x] After an upgrade (test endpoint for now), the badge changes without logging in again (component test; in the browser: Free · Upgrade → Starter · 30 days left, `/ats` opens)
  - [x] 29 frontend tests pass

### Phase 17 — Real dashboard `[x]`
- **Build:** `DashboardService` counts saved and applied jobs, applications in the last 7 days (in one `$transaction`), the top 3 companies (`groupBy`) and the 5 latest applications, plus plan, trial and days left; ATS, portfolio and roadmap stay 0 until their phases. Dashboard page with stat cards; Free sees basic counts, paid users also see recent applications and top companies; tool tiles show a lock when not in the plan. Fixed: only a 401 logs you out now; a server or database outage shows "Cannot reach the server. Retrying…". Fixed a test pattern (`beforeEach(() => x.mockReset())` returns a function that Vitest runs as cleanup).
- **Learn:** aggregate queries (`count`, `groupBy`), designing an API response for a UI. Questions are in `notes/phase-17.md`.
- **Test:**
  - [x] An e2e test applies to 2 jobs and checks the dashboard shows `jobsApplied: 2` (plus saved count, last 7 days, top company, newest first)
  - [x] Unit tests for the service (3) and the page (2); offline vs 401 tests (2); backend 73 unit + 65 e2e, frontend 33; checked in the browser

## Part E — Features

### Phase 18 — Resume backend `[x]`
- **Build:** `Resume` model (userId, title, JSON `sections`: personal, summary, education, experience, skills, projects; createdAt/updatedAt; cascade delete) + migration `20261223170000_add_resume`. `GET/POST /resumes`, `GET/PATCH/DELETE /resumes/:id` (`ParseUUIDPipe`; own resumes only, others 404). Nested DTO validation with length and count caps. Plan limits Free 1 / Starter 3 / Pro unlimited (`RESUME_LIMITS`, still a proposal to confirm). The old `/resume/export` stub stays until Phase 20.
- **Learn:** JSON columns vs normalized tables, REST design (GET, POST, PATCH, DELETE). Questions are in `notes/phase-18.md`.
- **Test:**
  - [x] An e2e test covers create → update → list → delete (plus bad input 400, plan limits 403, no login 401)
  - [x] A user can't read, change or delete another user's resume (404, and it stays unchanged)
  - [x] 7 unit tests; backend 79 unit + 73 e2e pass

### Phase 19 — Resume builder UI `[x]`
- **Build:** `/resumes` (list, create, delete; plan limit 403 → message + Plans link) and `/resumes/:id` editor: `ResumeForm` (personal, summary, experience, education, projects, skills; add/remove entries) driven by `editorReducer` (`useReducer`), `ResumePreview` updating live, and `useAutosave` (PATCH 1 s after typing stops, status line, unsaved edits sent on leave). Fixed the offline retry, which ran only once.
- **Learn:** complex form state, splitting a UI into components, `useReducer`. Questions are in `notes/phase-19.md`.
- **Test:**
  - [x] Edits are still there after a reload (browser: created a resume, typed a summary and a company, "All changes saved", reloaded — both there)
  - [x] Component tests cover adding and removing an experience entry (form and preview), autosave after 1 s and the save-failed message; reducer tests (3); retry test; 41 frontend tests

### Phase 20 — Resume PDF export `[x]`
- **Build:** `ResumePdfService` draws an A4 resume with `pdfkit` (pinned to 0.20.x: 0.21's fontkit 3 is ESM-only and breaks Jest) and returns the document stream; `GET /resumes/:id/pdf` wraps it in `StreamableFile` with `application/pdf` and `attachment; filename="<safe-title>.pdf"`, gated by `@RequirePlan('STARTER')`. The old `/resume/export` stub is removed. The editor's **Download PDF** saves first, downloads the blob, and shows Upgrade required on 403.
- **Learn:** streams, content-type and content-disposition headers, generating files on the server. Questions are in `notes/phase-20.md`.
- **Test:**
  - [x] A STARTER (trial) user downloads a valid PDF (`%PDF-` … `%%EOF`, right headers); a FREE user gets 403; another user's resume 404; no login 401
  - [x] The PDF opens and contains the user's name (Author field in tests; opened the real file: name, contact line, sections and dates all render)
  - [x] Backend 84 unit + 73 e2e, frontend 43 tests pass

### Phase 21 — ATS analyzer backend `[x]`
- **Build:** `POST /ats/analyze` (multipart: `resume` PDF + `jobDescription`, 30–20000 chars), Starter+ only. Multer memory storage, 2 MB / 1 file, `fileFilter` PDF only (415), plus a `%PDF-` byte check; broken PDF 400, no text (scan) 422. Text via `pdf-parse` 1.1.1 (`lib/pdf-parse.js`, max 10 pages). `keywords.ts`: tokenizer that keeps c++/c#/node.js, stop words + job-ad filler, tiny stemmer, top 30 keywords by frequency, score = matched ÷ keywords.
- **Learn:** file uploads, validating uploads safely, basic text processing (tokenizing, stop words). Questions are in `notes/phase-21.md`.
- **Test:**
  - [x] Unit tests for the scoring function on fixed sample texts give the expected scores (16 tests: tokenizer, stemmer, keywords, scores 33/100/0, empty job)
  - [x] Uploading a non-PDF (415), a fake PDF (415) or a file over 2 MB (413) is rejected; a real pdfkit-made PDF is scored (8 e2e tests); backend 104 unit + 81 e2e pass

### Phase 22 — ATS UI and smarter matching `[x]`
- **Build:** `/ats` page (upload + job box, client-side PDF/2 MB checks, score ring, found/similar/missing chips, recent analyses). `AtsResult` model + migration `20261224090000_add_ats_result`; `GET /ats/results` (last 10, login only); dashboard `atsScore` = latest (null before the first). Matching: synonyms, keyword weights (cap 3), and for Pro half credit for similar words by cosine similarity of character trigrams (threshold 0.55). Replaced `pdf-parse` (its old pdf.js failed ~1 in 8 valid PDFs) with `pdfjs-dist` 3.11 legacy. Fixed the stemmer cutting `node.js`. Real embeddings (`@huggingface/transformers`) were not used: model download, network and ESM; see the notes.
- **Learn:** embeddings and cosine similarity (at a basic level), running ML models in JS. Questions are in `notes/phase-22.md`.
- **Test:**
  - [x] A resume that matches the job scores higher than an unrelated one (unit and e2e)
  - [x] The dashboard shows the latest ATS score (e2e; in the browser: uploaded a PDF, scored 50, dashboard showed 50)
  - [x] 30-PDF regression test for the parser; 6 AtsPage tests; backend 120 unit + 85 e2e, frontend 49

### Phase 23 — Portfolio `[x]`
- **Build:** `Portfolio` model (unique userId and slug, headline, bio, JSON projects and links, views) + migration `20261224120000_add_portfolio`. `GET/PUT/DELETE /portfolio` (save is Starter+), public `GET /portfolio/public/:slug` (no login, public fields only, atomic view increment, 404 while the owner is on Free). Slug rules (3–40, a-z 0-9 single hyphens, reserved words), taken slug 409 via the unique index, http(s)-only links. Frontend: `/portfolio` editor and public `/p/:slug` page with title and meta description (`usePageMeta`), safe links, StrictMode-safe view count. Dashboard shows portfolio views.
- **Learn:** public vs private routes, unique slugs, SEO basics (title and meta tags). Questions are in `notes/phase-23.md`.
- **Test:**
  - [x] The public page loads in a logged-out browser (browser: logged out, opened `/p/ui-check`, title "UI Check — Portfolio"; 1 view recorded)
  - [x] The view count goes up and appears on the dashboard (e2e: 3 views → dashboard 3; 5 views at once all counted)
  - [x] Duplicate slugs are rejected (e2e 409; the owner can save again with the same slug)
  - [x] Backend 132 unit + 97 e2e, frontend 55 tests

### Phase 24 — Career roadmap `[x]`
- **Build:** `Roadmap` → `RoadmapStep` (one-to-many), `UserRoadmap`, `StepProgress` (composite key) + migration `20261224150000_add_roadmaps`. Idempotent seed (`npx prisma db seed`, `prisma/seed-roadmaps.ts`): Frontend Developer, Data Analyst, Backend Developer, 10 steps each; e2e setup seeds the test DB. `/roadmaps` API: list, detail, start (Starter 1 active, Pro unlimited), stop, tick/un-tick. Dashboard `roadmapProgress` = done ÷ all steps of started roadmaps. Frontend list and checklist pages with optimistic ticks; placeholder page removed; Vitest timeout 15 s.
- **Learn:** one-to-many relations, seeding data (`prisma db seed`). Questions are in `notes/phase-24.md`.
- **Test:**
  - [x] Seeding creates the templates (e2e checks the count; running the seed twice changes nothing)
  - [x] Ticking 3 of 10 steps shows 30% on the dashboard (e2e; in the browser: started Frontend Developer, ticked 3, dashboard showed 30%)
  - [x] Starter limit 403, Pro unlimited, 409 before start, foreign step 404; backend 147 unit + 106 e2e, frontend 59

## Part F — Production

### Phase 25 — Real payments `[x]`
- **Build:** Razorpay (test mode). `Payment` model + migration `20261224180000_add_payments`. `POST /payments/order` (plan rules, price from env, order via `RazorpayClient`), `POST /payments/verify` (Checkout HMAC of order|payment with the key secret), `POST /payments/webhook` (HMAC of the raw body with the webhook secret; `rawBody: true`), `GET /payments/prices`. One idempotent `markPaid()` (`updateMany where status CREATED` in a transaction) upgrades for 30 days; amount checked; constant-time compare; live keys refused unless `PAYMENTS_LIVE=true`. Removed `POST /subscription/upgrade*`. Frontend: Plans page shows prices and opens Razorpay Checkout, then verifies; a closed window changes nothing.
- **Learn:** payment flows, webhooks, signature verification, idempotency (a webhook arriving twice must not double-upgrade). Questions are in `notes/phase-25.md`.
- **Test:**
  - [x] A test-mode payment upgrades the plan (e2e with a fake Razorpay and a signed webhook, and via Checkout verify)
  - [ ] Manual: a real Razorpay test-card payment — waits for Razorpay test keys (checked in the browser: prices show, Upgrade says "Payments are not set up yet")
  - [x] A webhook with a tampered signature is rejected (401; plan unchanged)
  - [x] Replaying the same webhook changes nothing (same end date, one PAID row; webhook after verify also no-op)
  - [x] Calling the old upgrade endpoint directly no longer works (404 for all three)
  - [x] Backend 164 unit + 116 e2e, frontend 61 tests

### Phase 26 — Security hardening `[x]`
- **Build:** `helmet` and CORS origins from `CORS_ORIGINS` in one `configureApp()` (used by main.ts and tests). Startup check (`validateEnv`): `JWT_SECRET` ≥ 32 characters and `DATABASE_URL` set, empty placeholders count as unset. Password reset: `POST /auth/forgot-password` (same answer for any email, 3/min) and `POST /auth/reset-password` (5/min); 32-byte token, only its SHA-256 stored, 30 minutes, once; a reset bumps `tokenVersion` so every older login token gets 401. Login token now holds only `{ sub, ver }`. Search words no longer logged. Swagger off in production unless `SWAGGER=true`; `PORT` from env. Frontend `/forgot-password`, `/reset-password` (token removed from the address bar). No email provider yet: the link goes to the dev console.
- **Learn:** the OWASP Top 10 (basics), CORS, security headers, `npm audit`. Questions are in `notes/phase-26.md`.
- **Test:**
  - [x] `npm audit` has no high or critical issues (or each one has a written reason): fixes applied; every remaining one has a reason in `notes/phase-26.md`; frontend production dependencies have 0
  - [x] Response headers include the helmet defaults (e2e; checked with `curl -I`; Swagger UI still works)
  - [x] The password reset token works once, then expires (e2e: works once, second use 400, expired 400, newer link replaces older, old login token 401, 4th request a minute 429)
  - [x] Backend 181 unit + 124 e2e, frontend 65 tests

### Phase 27 — Errors, logging and health `[x]`
- **Build:** `AllExceptionsFilter` (APP_FILTER): every error is `{ statusCode, error, message, path, timestamp, requestId }`; unexpected errors become a plain 500 and are logged with their stack; Prisma P2025 → 404; malformed JSON → 400 without parser details; no query strings in `path` or messages. `RequestIdMiddleware`: `X-Request-Id` (a safe caller id is kept) and one log line per request (method, path, status, ms, id; never bodies, queries or headers). `createLogger()`: `LOG_LEVEL`, `LOG_FORMAT=json`. `GET /health`: `SELECT 1` within 2 s, 200 or 503, never rate limited. `enableShutdownHooks()` for graceful shutdown.
- **Learn:** observability basics, log levels, what health checks are used for. Questions are in `notes/phase-27.md`.
- **Test:**
  - [x] `/health` returns 200 normally and an error when the database is stopped (e2e with a refusing database: 503; by hand: `docker stop tucf-postgres` → 503, start → 200 without restarting the API)
  - [x] Every error response has the same shape (e2e: 404, 401, 400, malformed JSON, 503; unit: 500 hides details)
  - [x] Backend 189 unit + 135 e2e

### Phase 28 — Continuous integration `[x]`
- **Build:** `.github/workflows/ci.yml` on every push and pull request. Backend job: `npm ci`, `prisma generate`, `lint:check` (no --fix), unit tests, e2e tests against a `postgres:17-alpine` service container named `tucf_test`, build. Frontend job: `npm ci`, lint, Vitest, build. Node 24, npm cache, newer pushes cancel older runs.
- **Learn:** CI/CD concepts, YAML workflows, GitHub Actions service containers. Questions are in `notes/phase-28.md`.
- **Test:**
  - [x] A green check on GitHub (first run on `93dedc0`: both jobs passed)
  - [x] A deliberately broken test turns the check red (then revert it): pushed to a throwaway branch `ci-red-check`; the frontend job failed at its Tests step; branch deleted, `main` never had it

### Phase 29 — Docker and deployment `[x]` (live deploy waits for a host)
- **Build:** `Backend/Dockerfile` (multi-stage, prod and no optional packages, non-root `node` user, `HEALTHCHECK` on /health) with `docker-entrypoint.sh` (`prisma migrate deploy` → seed → `exec node`); `Frontend/Dockerfile` (Vite build → nginx serving the SPA and proxying `/api`, security headers, 1-year asset cache); `docker-compose.yml` gains `backend` and `frontend` under the `app` profile (web on `WEB_PORT`, default 8080; API not published). `TRUST_PROXY` so the rate limit sees visitors, not nginx; `dotenv` moved to dependencies; `.gitattributes` keeps `*.sh` LF; `.dockerignore` keeps `.env` out of images. Deployment guide: `docs/DEPLOY.md` (VPS + Caddy HTTPS, secrets on the server, webhook, releases, backups).
- **Learn:** containers, images vs containers, environment-specific config, HTTPS and domains. Questions are in `notes/phase-29.md`.
- **Test:**
  - [x] `docker compose up` runs the whole stack locally (`docker compose --profile app up -d --build`; on this machine `WEB_PORT=8088` because 8080 is taken): all three containers healthy, /api/health 200, sign-up and dashboard through nginx, JSON logs, API runs as `node`, a faked `X-Forwarded-For` can't dodge the login limit
  - [ ] The live URL works: register, search and save a job — **waits for you to pick a host and domain** (steps in `docs/DEPLOY.md`); search also needs Adzuna keys
  - [x] Production migrations ran with `prisma migrate deploy` (the container runs it on every start, before the API; it found the 16 migrations already applied here, and CI applies all of them to a fresh database on every run)

### Phase 30 — Final E2E, polish and docs `[x]`
- **Build:** Playwright journey (`Frontend/e2e/journey.spec.ts`): register → search (Adzuna faked) → save → resume → PDF export → ATS on that PDF → upgrade to Pro with a signed test payment (Checkout faked, signature checked by the real API; `RAZORPAY_FAKE_ORDERS`, refused in production) → dashboard. `playwright.config.ts` starts its own API (3100, tucf_test, migrate + seed) and Vite (5180); Edge locally, Chromium in a third CI job. Performance: 13 lazy-loaded pages; indexes `SavedJob(userId, savedAt)` and `AppliedJob(userId, appliedAt)`. Dark-mode contrast fix. New README (features, screenshots, architecture, setup, settings, tests, layout) and `docs/DEPLOY.md`. ATS stop words gain "wanted", "hiring", "seeking".
- **Learn:** browser end-to-end testing, Lighthouse, writing documentation for others. Questions are in `notes/phase-30.md`.
- **Test:**
  - [x] Playwright suite is green locally and in CI (locally in Edge; on GitHub the "Browser journey" job passed on `81786ac`). A second test checks FRD UI-02: all 11 main pages fit a 360 px phone with no sideways scroll
  - [x] Lighthouse score of at least 80 for performance and accessibility: 100 / 100 / 100 (performance, accessibility, best practices) on `/` and `/login` after fixing dark-mode contrast (was 94)
  - [ ] A friend can set up the project from the README alone — needs a person; the README was written for exactly that

---

## Progress log

| Phase | Started | Finished | Notes |
|---|---|---|---|
| 1 | 2026-12-22 | 2026-12-22 | Code pushed to GitHub (commit 5b30c13); notes skipped (already familiar) |
| 2 | 2026-12-22 | 2026-12-22 | Postgres 17 in Docker on port 5433; 6 migrations applied; no schema drift |
| 3 | 2026-12-22 | 2026-12-22 | API runs; 13/13 unit + 1/1 e2e tests pass; fixed auth specs and start:prod path; trial 403 confirmed (Phase 8) |
| 4 | 2026-12-22 | 2026-12-22 | Global PrismaModule; DB connections 3 → 1; singleton test added; 14/14 tests pass |
| 5 | 2026-12-22 | 2026-12-22 | ValidationPipe + DTO rules; 26 unit + 9 e2e tests pass; .prettierrc restored |
| 6 | 2026-12-22 | 2026-12-22 | tucf_test DB with wipe guard; AuthService 100% covered; 31 unit + 20 e2e pass |
| 7 | 2026-12-22 | 2026-12-22 | /auth/me; case-insensitive emails; login limited to 5/min; token tests; 31 unit + 29 e2e pass |
| 8 | 2026-12-23 | 2026-12-23 | Trial bug fixed (trial = STARTER); @RequirePlan + PlanGuard on 4 paid routes; 54 unit + 45 e2e pass |
| 9 | 2026-12-23 | 2026-12-23 | Adzuna settings from .env, Logger, error mapping, /jobs/debug removed; 11 mocked unit tests; real search waits for keys |
| 10 | 2026-12-23 | 2026-12-23 | Unique (userId, jobId) + dedupe migration; 409 on repeats; DELETE /jobs/saved/:jobId; 65 unit + 59 e2e pass |
| 11 | 2026-12-23 | 2026-12-23 | Search cached 10 min; global 100/min rate limit; lint clean; 71 unit + 62 e2e pass |
| 12 | 2026-12-23 | 2026-12-23 | React skeleton: router, layout, navbar, theme toggle; /api proxy to port 3000; build + lint pass |
| 13 | 2026-12-23 | 2026-12-23 | AuthContext, protected routes, login/register pages, 401 auto-logout; 9 frontend tests; manual flow checked |
| 14 | 2026-12-23 | 2026-12-23 | Jobs page with loading/empty/error states and paging; search kept in the URL; 16 frontend tests |
| 15 | 2026-12-23 | 2026-12-23 | Save/unsave/apply buttons with optimistic updates; Saved and Applied pages; 22 frontend tests |
| 16 | 2026-12-23 | 2026-12-23 | Pricing page, plan badge with days left, FeatureGate/Upgrade required; 29 frontend tests |
| 17 | 2026-12-23 | 2026-12-23 | Real dashboard counts (count, groupBy); stat cards; outage no longer logs out; 73+65 backend, 33 frontend tests |
| 18 | 2026-12-23 | 2026-12-23 | Resume model (JSON sections) + CRUD; own resumes only; plan limits 1/3/unlimited; 79 unit + 73 e2e |
| 19 | 2026-12-23 | 2026-12-23 | Resume list + editor (useReducer, live preview, 1 s autosave); retry fix; 41 frontend tests |
| 20 | 2026-12-23 | 2026-12-23 | PDF export with pdfkit, streamed, Starter+ only; Download PDF button; 84+73 backend, 43 frontend tests |
| 21 | 2026-12-24 | 2026-12-24 | POST /ats/analyze: PDF upload (2 MB, PDF only, byte check), pdf-parse, keyword score; 104 unit + 81 e2e |
| 22 | 2026-12-24 | 2026-12-24 | ATS page (gauge, chips, history); results saved, latest on dashboard; synonyms, weights, Pro trigram-cosine matching; pdf-parse → pdfjs-dist; 120+85 backend, 49 frontend |
| 23 | 2026-12-24 | 2026-12-24 | Portfolio model + API, public /p/:slug with view counter and meta tags, editor; 409 on taken slug; 132+97 backend, 55 frontend |
| 24 | 2026-12-24 | 2026-12-24 | Roadmap models + seed (3 templates × 10 steps), start/tick API with plan limits, checklist UI, dashboard 30% check; 147+106 backend, 59 frontend |
| 25 | 2026-12-24 | 2026-12-24 | Razorpay test-mode payments: order, Checkout verify, signed webhook, idempotent markPaid; free upgrade endpoints removed; 164+116 backend, 61 frontend |
| 26 | 2026-12-24 | 2026-12-24 | helmet, CORS from env, startup secret check, one-time hashed reset tokens, token version logout, audit with reasons; 181+124 backend, 65 frontend |
| 27 | 2026-12-24 | 2026-12-24 | One error shape with request ids, request log lines, LOG_LEVEL/LOG_FORMAT, /health with DB check, graceful shutdown; 189+135 backend |
| 28 | 2026-12-24 | 2026-12-24 | GitHub Actions: lint, unit, e2e (Postgres service) and build for both apps; green on main, red on a broken-test branch |
| 29 | 2026-12-24 | 2026-12-24 | API and web images, compose --profile app (all healthy locally), migrations on start, TRUST_PROXY, deploy guide; live URL waits for a host |
| 30 | 2026-12-24 | 2026-12-24 | Playwright journey + 360 px phone test, green locally and in CI; lazy pages, date indexes, Lighthouse 100/100/100, new README |
