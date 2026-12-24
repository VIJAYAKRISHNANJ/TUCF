# Phase 26 — Security hardening

**Result:**
- **Security headers:** `helmet` sends them on every response. That covers `X-Content-Type-Options: nosniff`, `X-Frame-Options`, HSTS, `Referrer-Policy: no-referrer` and a default Content-Security-Policy. The `X-Powered-By: Express` banner is gone.
- **CORS:** allowed origins now come from `CORS_ORIGINS`, a comma-separated list that defaults to `http://localhost:5173`.
- **Shared setup:** `src/setup-app.ts` holds this setup, so `main.ts` and the e2e tests send the same headers.
- **Startup checks:** `src/common/env.ts` stops the app when `JWT_SECRET` is shorter than 32 characters or `DATABASE_URL` is missing. The error names the setting, never its value. An empty `KEY=""` counts as "not set".
- **Password reset:**
  - `POST /auth/forgot-password` returns the same answer whether or not the email has an account, and is limited to 3 per minute.
  - `POST /auth/reset-password` takes the token and a new password, limited to 5 per minute.
  - The token is 32 random bytes and only its SHA-256 hash is stored. It lasts 30 minutes and works once. A newer link replaces an older unused one.
  - Pages: `/forgot-password`, `/reset-password`, and a "Forgot password?" link on the login page.
- **Logs out every device:** each user has a `tokenVersion`, and login tokens carry it as `ver`. A reset increments it, so every older token gets 401.
- **Smaller login token:** it carries only `{ sub, ver }`. Before, it also held email, name and role, and anyone holding a token can read it.
- **Logs without user data:** job search no longer logs the search words or the city.
- **Swagger:** off in production unless `SWAGGER=true`. The app reads `PORT` from env.

**No email provider yet.** Outside production, `MailService` prints the reset link to the server console so you can test. In production it only logs that no email was sent. Sending real email is an FRD open question.

**First idea that failed (worth knowing):** at first, tokens issued before `passwordChangedAt` were refused. A JWT's `iat` has 1-second precision, so a token issued in the same second as the reset still worked, and the e2e test caught it. A version number has no clock problem.

## Questions to answer in your own words

1. `forgot-password` answers the same for unknown emails. What attack does that stop? The response *time* can still differ, since a real account does a DB write and an email. How would you close that gap?
2. Only the token's hash is stored, but passwords use bcrypt, not SHA-256. Why is a fast hash fine for a 32-byte random token but wrong for a password?
3. The reset token travels in the URL. Name two places a URL leaks to. Which of them do `Referrer-Policy: no-referrer` and the page's `history.replaceState` each close?
4. CORS stops `evil.example` from reading API answers in a browser. Why does it **not** stop someone calling the API with `curl`? What does protect the API then?
5. Pick three OWASP Top 10 categories. For each, point to the line in TUCF that defends against it, or say what is still missing.
6. Why is a JWT with `{ sub, ver }` safer than one with email and role? What would still break if the role stayed in the token and a user was downgraded?
7. `npm audit` lists issues in dev-only tools (Jest, ESLint) and in production code. Which kind matters more for a deployed server, and why? See the audit notes below.

## Try it yourself

- `curl -I http://localhost:3000/` and read the headers
- Log in, then use "Forgot password?" and copy the link from the backend console. Reset the password, then try the old token on `/auth/me`.
- Set `JWT_SECRET=short` in `.env` and start the backend: read the error

## npm audit (24 Dec 2026)

`npm audit fix` (no breaking changes) was run in both apps: the backend went from 49 issues to 27; the frontend has 20 left, all in dev tools. **Frontend production dependencies: 0 issues.** What is left, with the reason it stays for now:

| Package (severity) | Where | Why it stays | Plan |
|---|---|---|---|
| `pdfjs-dist` 3.11 (high, CVE-2024-4367) | Backend, production | The flaw runs code from a crafted font only when `isEvalSupported` is on; `PdfTextService` turns it off. 4.2+ is ESM-only and breaks Jest again (see Phase 22). | Move to pdfjs-dist 4+/5 when the backend moves to ESM or Vitest |
| `tar` (critical), `@mapbox/node-pre-gyp` | Backend, via `canvas`, an *optional* pdf.js add-on | Only used to unpack `canvas` at install time, never while the server runs. The Docker image installs with `--omit=optional`, so it is not there at all. | Goes away with the pdfjs-dist upgrade |
| `effect`, `mysql2` (high) | Backend, inside the `prisma` CLI | The CLI runs migrations; it never handles a web request. Fix = Prisma 8 (major). | Upgrade Prisma in its own phase, with the migration tests |
| `brace-expansion` (high, ReDoS) | Backend and frontend, deep in file-matching tools | Needs an attacker-controlled glob pattern; TUCF never passes user input to globs. | Clears with the next major tool updates |
| `glob`, `minimatch`, `@nestjs/cli`, `@babel/*` | Backend dev tools | Build and test tools only; not in the running server. Fix = `@nestjs/cli` 12 (major). | Next Nest major upgrade |
| `vitest`, `vite`/`esbuild`, `jsdom`, `tinypool`, `parse5` | Frontend dev tools | Dev server and tests only; the built site is static files. The esbuild issue affects the dev server, which listens on localhost only. | Upgrade Vite 8 / Vitest 5 together in one change |
