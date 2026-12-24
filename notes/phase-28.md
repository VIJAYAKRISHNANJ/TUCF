# Phase 28 — Continuous integration

**Result:** `.github/workflows/ci.yml` runs on every push and pull request, as two jobs side by side:

| Job | Steps |
|---|---|
| Backend | `npm ci` → `prisma generate` → `lint:check` → unit tests → write `.env.test` → e2e tests → build |
| Frontend | `npm ci` → lint → Vitest → build (type check + bundle) |

- **Database:** the backend e2e tests run against a **service container**, a throwaway `postgres:17-alpine` named `tucf_test` that only lives for that job. The e2e safety guard ("only a `*_test` database may be wiped") applies there too.
- **Settings:** the database URL and JWT secret in the workflow are test-only values, not secrets. Real secrets (Razorpay, Adzuna) are never needed in CI: the tests fake those services.
- **Speed:** a newer push to the same branch cancels the run still going (`concurrency`), and npm downloads are cached.
- **Linting:** `npm run lint:check` lints without `--fix`. In CI a lint problem must fail the run, not be silently fixed in a copy that is thrown away.

**Proving it fails:** a deliberately broken test was pushed to a throwaway branch `ci-red-check`. Its run turned red, and then the branch was deleted. `main` never had the broken test.

## Questions to answer in your own words

1. Why does CI use `npm ci` and not `npm install`? What would go wrong with `npm install` on a fresh machine?
2. The Postgres in CI is a *service container*. How does the job reach it (which host and port), and why does `options: --health-cmd …` matter for the first e2e test?
3. Lint, unit tests, e2e tests and build run in that order. Why put the fast checks first? What does `timeout-minutes` protect you from?
4. The workflow writes `.env.test` from two `env:` values that are visible in the repo. Why is that safe here? Where would you put a value that must stay secret (GitHub → Settings → Secrets), and how does a workflow read it?
5. CI ran on Linux, you develop on Windows. Name one bug that would show up only on Linux (hint: file names, line endings), and one that shows up only on Windows.
6. "Green on my machine, red in CI" usually means something on your machine isn't in the repo. List three such things in this project (think `.env`, the database, generated files).
7. What would you add to turn this CI into CD (continuous deployment), and what check would you want before an automatic deploy?

## Try it yourself

- Open the repo on GitHub → **Actions** and read one run's logs
- Make a branch, break a test, push it, and watch the red ✗; delete the branch afterwards
- Add a status badge to the README: `![CI](https://github.com/<you>/TUCF/actions/workflows/ci.yml/badge.svg)`
