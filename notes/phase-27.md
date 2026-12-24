# Phase 27 — Errors, logging and health

**Result:** every error response now has the same shape:

```json
{ "statusCode": 404, "error": "Not Found", "message": "No such resume",
  "path": "/resumes/…", "timestamp": "2026-12-24T08:14:05.455Z", "requestId": "0860912b-…" }
```

- **One error format.** `AllExceptionsFilter` (registered as `APP_FILTER`, so tests get it too) handles every error the same way:
  - HTTP errors keep their status and message. Validation errors keep their list of messages.
  - A 4xx from Express middleware, such as malformed JSON, gets a short message and none of the parser's details.
  - Prisma's "record not found" (P2025) becomes a 404.
  - Anything unexpected becomes a plain 500 "Something went wrong on our side." The details and stack trace go to the log only.
  - `path` leaves out the query string, and an unknown route's "Cannot GET …" message is trimmed to the path for the same reason.
- **Request IDs.** `RequestIdMiddleware` gives each request an `X-Request-Id` and reuses a safe one sent by the caller. When a request finishes it logs one line with method, path, status, time in ms and the request id. It never logs bodies, query strings or headers. Errors raised before the middleware runs (malformed JSON) get their id from the filter.
- **Structured logs.** `createLogger()` reads `LOG_LEVEL` (default `log`; `debug` adds detail) and `LOG_FORMAT=json` (one JSON object per line, for log services).
- **`GET /health`.**
  - It runs `SELECT 1` with a 2-second limit.
  - Answers 200 `{ status: "ok", checks: { database: "up" } }`, or 503 "Database is not reachable" in the common error shape.
  - It is never rate limited.
- **Graceful shutdown.** `app.enableShutdownHooks()`: on SIGTERM (`docker stop`, a deploy) the app finishes requests and closes database connections before exiting.

**Checked by hand:** with the backend running, `docker stop tucf-postgres` made `/health` answer 503 within a second; after `docker start` it answered 200 again, with no restart of the API.

## Questions to answer in your own words

1. The 500 answer hides the real error. A user reports "it broke". Walk through how the `requestId` they see lets you find the stack trace in the logs, and why that is better than sending the stack to the browser.
2. `/health` checks the database but not Adzuna or Razorpay. Why should an outside API being down usually **not** make your health check fail? Think about what a load balancer does with a 503.
3. Liveness vs readiness: Kubernetes asks two questions, "is the process alive?" and "can it take traffic?". Which one is `/health` today? What would the other one check?
4. Why is a JSON log line easier to work with than `GET /jobs/saved 200 12ms` when you have millions of lines? What would you search for to find every slow request for one user, and what is missing to do that?
5. A caller can send its own `X-Request-Id`. Why accept it at all, and why reject `<script>`?
6. With graceful shutdown on, what happens to a PDF download that is half sent when `docker stop` arrives? And without it?
7. Log levels: give an example of a message that belongs at each of `error`, `warn`, `log` and `debug` in TUCF.

## Try it yourself

- `curl -i http://localhost:3000/nope` and `curl -i -X POST localhost:3000/auth/login -H "Content-Type: application/json" -d "{bad"`
- Start the backend with `LOG_FORMAT=json` and watch the request lines
- Stop the database (`docker stop tucf-postgres`), call `/health`, then start it again
