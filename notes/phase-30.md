# Phase 30 — Final E2E, polish and docs

**Result:**

**1. Playwright journey** (`Frontend/e2e/journey.spec.ts`): one test drives a real browser through a new user's whole path. It registers, searches jobs, saves one (and checks it after a reload), builds a resume, exports the PDF, runs the ATS check on that PDF, upgrades to Pro with a test payment, and checks the dashboard.
- `playwright.config.ts` starts its own API on port 3100: it builds, migrates and seeds `tucf_test`, guarded like the Jest e2e tests. It also starts Vite on 5180, so your dev servers on 3000 and 5173 are not touched.
- Only two outside services are faked, at the network edge:
  - Adzuna's search answer;
  - Razorpay's `checkout.js`. The stand-in signs the payment with the test key secret, the way Razorpay does, and the API checks that signature for real.
- The API's `RAZORPAY_FAKE_ORDERS=true` makes up order ids without calling Razorpay. It is refused in production.
- Locally the test uses the Edge already on Windows; CI uses Playwright's Chromium. It runs as a third CI job, after the backend and frontend jobs pass.

**Phone check** (`Frontend/e2e/mobile.spec.ts`, FRD UI-02): a new user at 360 × 740 opens 11 main pages. Each must show its heading and must not scroll sideways. All pass.

**2. Performance pass**
- **Lazy routes:** 13 pages load their code when first opened (`React.lazy` + `Suspense` in `Layout`). The first visit downloads only the app shell and the home, login and sign-up pages. The rest, about 60 KB of page code, comes later. Most of the main bundle (91 KB gzipped) is React, the router and axios, which every page needs.
- **Database indexes:** `SavedJob(userId, savedAt)` and `AppliedJob(userId, appliedAt)`, for the dashboard's "last 7 days" and "latest 5" and the Saved page order. With today's small tables Postgres may still scan the table; the indexes pay off as rows grow.

**3. Lighthouse** on the production build (`vite preview`), in Edge:

| Page | Performance | Accessibility | Best practices |
|---|---|---|---|
| `/` | 100 | 100 | 100 |
| `/login` | 100 | 100 | 100 |

The first run gave Accessibility 94. Grey `slate-500` text on the dark background is a 4.23:1 contrast, and WCAG AA needs 4.5:1 for small text. One CSS rule switches it to `slate-400` on dark pages (7.1:1).

**4. README** rewritten from scratch:
- features and screenshots (saved by the browser test with `SCREENSHOTS=1`);
- an architecture diagram and the stack;
- setup in 4 steps, the Docker option, every setting, how to run each kind of test, and the project layout.

Also [docs/DEPLOY.md](../docs/DEPLOY.md).

## Questions to answer in your own words

1. The journey test fakes Adzuna and Razorpay but nothing else. Why fake those two? What would break, or become slow or flaky, if the test called them for real?
2. The fake Checkout signs payments with the test key secret. Why does this still test the real payment code on the server? Which part of the real flow does it *not* test?
3. One long journey test vs. many small ones: list one strength of each. Why is a journey test worth having even with 190+ unit tests?
4. `React.lazy` makes the first load smaller but adds a short wait the first time each page opens. When is that a bad trade? How could you hide the wait (hint: prefetch on hover)?
5. An index makes reads faster and writes slower. For `AppliedJob(userId, appliedAt)`, which queries get faster, and which write pays the cost?
6. Lighthouse ran on `/` and `/login` only. Why are pages behind a login harder to measure? How could the Playwright journey measure them?
7. Contrast 4.23:1 vs 4.5:1 sounds like a tiny difference. Who is it for, and why are these rules in numbers at all instead of "make it readable"?

## Try it yourself

- `cd Frontend && npx playwright test --headed` and watch the whole journey
- `npx playwright test --ui` to step through it
- In DevTools → Network, open the dashboard after a fresh load and watch `DashboardPage-….js` arrive only then
