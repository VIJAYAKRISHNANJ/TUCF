# Phase 17 — Real dashboard

**Result:** `GET /dashboard` now counts the user's own rows: saved jobs, applied jobs, applications in the last 7 days, the top 3 companies applied to (`groupBy`) and the 5 latest applications. It also gives the plan, trial and days left. ATS, portfolio and roadmap values stay at 0 until Phases 22–24. The dashboard page shows stat cards; Free users get the basic counts, and paid users also get recent applications and top companies. The tools are shown with a lock when the plan doesn't include them.

Also fixed: a server restart or database outage no longer logs you out. Only a 401 does; otherwise the app shows "Cannot reach the server. Retrying…" and tries again every 5 seconds.

## Questions to answer in your own words

1. `count()` vs `findMany().length`: why is counting in the database better, even for small numbers?
2. Read the `groupBy` call. Write the SQL it produces (hint: `GROUP BY "company" ORDER BY COUNT(*) DESC LIMIT 3`).
3. Four queries run inside `$transaction([...])`. What does a transaction guarantee here that four separate `await`s don't?
4. The service takes `now` as a parameter. How does the test use it to check "last 7 days" without waiting a week?
5. The API returns `atsScore: 0` before the ATS exists. Is 0 or `null` the better "not yet" value? What would the UI show for each?
6. The dashboard is open to Free users but shows less. Is that check done on the server or in the browser here? Should it move to the server, and why?
7. Bug found in this phase: `beforeEach(() => get.mockReset())` broke a test. Why? (Hint: what does `mockReset()` return, and what does Vitest do with a function returned from `beforeEach`?)

## Try it yourself

- Apply to a few jobs, then open `/dashboard`
- Stop the backend with the app open, reload `/dashboard`, then start the backend again
