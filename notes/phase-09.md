# Phase 9 — Job search solid

**Result:** `AdzunaService` reads country, page size and timeout from `.env`. It logs with Nest's `Logger` and turns every Adzuna failure into a clear HTTP error. The public `/jobs/debug` route is gone, and `GET /jobs/search` validates `q`, `location` and `page` with a DTO. 11 new unit tests mock axios.

**Still open:** the real search for `react developer` in `chennai` needs your Adzuna keys in `Backend/.env` (see "Try it yourself").

## Questions to answer in your own words

1. When Adzuna answers **401** (our keys are wrong), our API now returns **503**, not 401. Why would passing 401 through confuse the web app? (Hint: what does a frontend usually do when it sees 401?)
2. A timeout is set to 10 seconds. What happens to your server's users if an external API hangs and there is **no** timeout? What happens if the timeout is too short?
3. When a city search finds nothing, we search the whole country and return `usedFallbackWithoutWhere: true`. Why tell the caller instead of silently returning other cities' jobs?
4. The tests use `jest.mock('axios')`. Why is calling the real Adzuna from unit tests a bad idea? Name three reasons.
5. `ADZUNA_RESULTS_PER_PAGE=500` is ignored and 10 is used. Is ignoring a bad setting better or worse than refusing to start the server? Argue both sides.
6. Why was a public `/jobs/debug` route that returned Adzuna's raw answer dangerous? Think about quota and what the raw answer might reveal.
7. `Logger.debug` lines don't show in production by default. Which messages belong in `debug`, `warn` and `error`?

## Try it yourself

- Sign up at https://developer.adzuna.com, then put your `ADZUNA_APP_ID` and `ADZUNA_API_KEY` in `Backend/.env`
- `npm run start:dev`, then open http://localhost:3000/jobs/search?q=react%20developer&location=chennai
- Set `ADZUNA_TIMEOUT_MS=1`, restart, search again, and read the 503 message
