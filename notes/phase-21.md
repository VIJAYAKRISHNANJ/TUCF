# Phase 21 — ATS analyzer backend

**Result:** `POST /ats/analyze` takes `multipart/form-data` with a `resume` PDF and a `jobDescription` (30 to 20000 characters). It reads the PDF text with `pdf-parse` and scores keyword overlap. It returns `{ score, matched, missing, totalKeywords }`. Starter, Pro and trial users only.

**How the score works** (`src/ats/keywords.ts`):
1. `tokenize` lower-cases the text and keeps `+ # .` inside words, so `c++`, `c#` and `node.js` survive. It drops numbers and one-letter words.
2. Stop words and job-ad filler ("experience", "strong", "team") are skipped.
3. `normalizeToken` is a tiny stemmer: `apis` → `api`. It leaves `class`, `status`, `analysis` and a short list of names (`redis`, `kubernetes`) alone.
4. The job's keywords are its remaining words, most used first, at most 30.
5. `score = matched / keywords × 100`, rounded.

**Upload rules** (`src/ats/upload.ts`):
- Memory storage, so nothing is written to disk.
- One file, 2 MB maximum. A bigger file gets 413.
- `fileFilter` accepts only `application/pdf`; anything else gets 415.
- The service also checks that the first bytes are `%PDF-`, because the browser's content type is only a claim.
- A broken PDF gets 400. A PDF with no text (a scan) gets 422.

**Version note:** `pdf-parse` is pinned to 1.1.1 (CommonJS, works in Jest). Its `index.js` runs a debug script when loaded in some ways, so the app imports `pdf-parse/lib/pdf-parse.js`. `src/types/pdf-parse-lib.d.ts` gives that path its types.

## Questions to answer in your own words

1. `@RequirePlan` is a guard and `FileInterceptor` is an interceptor. Nest runs guards first. Why does that order matter for an upload endpoint? What would an attacker gain if the file were parsed before the plan check?
2. The `fileFilter` checks the mimetype and the service checks the `%PDF-` bytes. Give a request that passes the first check and fails the second. Then explain why checking the bytes still doesn't prove the PDF is safe to parse, and what the 10-page `max` protects against.
3. With memory storage, 2 MB uploads sit in RAM. Roughly how many requests at once would it take to use 1 GB? Which other limits in this app (rate limit, plan guard) keep that from happening, and which would you add for production?
4. The score is `matched / total`. A job that says "React" five times and "Jira" once weighs both the same. Write down a weighted formula. Then find a case where weighting makes the score *worse* at telling a good resume from a bad one.
5. The stemmer turns `kubernetes` into `kubernete` unless it is on the `NO_STEM` list. Matching would still work, since both sides are stemmed the same way. So why does the list exist? (Hint: where do `label` and `key` each end up?)
6. A resume says "Java" and the job wants "JavaScript". With today's tokenizer, is that a match? What about "React Native" vs "React"? Which of these is a bug and which is correct?
7. The first e2e test needed a longer timeout on a cold start. What is slow the first time, and why does it get faster on later runs in the same process?

## Try it yourself

- Open Swagger at http://localhost:3000/api, use **Authorize**, then try `POST /ats/analyze` with one of your resume PDFs
- Upload a `.txt` renamed to `.pdf` and see which check catches it
- Paste a real job ad and look at which "keywords" are noise. Add them to `STOP_WORDS` and run `npx jest keywords`.
