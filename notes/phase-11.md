# Phase 11 — Caching and rate limits

**Result:** Job search answers are kept in memory for 10 minutes (key = query + place + page, any letter case), so a repeat search doesn't call Adzuna. Every route now has a global rate limit of 100 requests a minute per address (`THROTTLE_LIMIT`, `THROTTLE_TTL_MS`). Login keeps its stricter 5 a minute. Answers carry `X-RateLimit-*` headers, and a 429 carries `Retry-After`. Whole-backend lint is now clean (it was 39 problems).

## Questions to answer in your own words

1. Adzuna's free plan allows a limited number of calls. If 50 people search "react developer chennai" in the same 10 minutes, how many Adzuna calls happen now, and how many before?
2. Why is the cache key lower-cased? What would go wrong if `React` and `react` were different keys? Could lower-casing ever give a wrong answer?
3. Name one downside of a 10-minute TTL and one of a 24-hour TTL. How would you choose?
4. We **don't** cache failures. What would users see for 10 minutes if a single Adzuna timeout were cached?
5. Both the cache and the rate-limit counts live in the server's memory. What breaks when you run 3 copies of the server behind a load balancer? What would you use instead? (Hint: Redis.)
6. Saved jobs are **not** cached, only search. Why would caching `GET /jobs/saved` be a bug unless you also clear it on save and delete?
7. The login route sets its own `@Throttle({ default: { limit: 5 } })`. How do a global limit and a per-route override work together?

## Try it yourself

- Start the server, search twice for the same thing, and watch the logs (the second has no Adzuna request)
- `curl -i http://localhost:3000/` and read the `X-RateLimit-Remaining` header go down
