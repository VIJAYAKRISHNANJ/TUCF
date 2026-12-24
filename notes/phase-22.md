# Phase 22 — ATS UI and smarter matching

**Result:** `/ats` has an upload box, a job description box, a score ring (green from 70, amber from 40, red below) and keyword chips: found, similar (Pro) and missing. Every analysis is saved in a new `AtsResult` table. `GET /ats/results` lists your last 10, and the dashboard shows the latest score ("—" before the first one).

**Smarter matching** (`src/ats/keywords.ts`):
- **Synonyms:** `js` → `javascript`, `k8s` → `kubernetes`, `postgres` → `postgresql`, `node` → `node.js`, and a few more. Both sides are mapped, so either spelling matches.
- **Weights:** a keyword counts as often as the job uses it, capped at 3.
- **Semantic matching (Pro only):** each missing keyword is compared with every resume word by **cosine similarity of character trigrams**. At 0.55 or above it counts as "similar" and earns half its weight. Examples: `analytics` ≈ `analytical` (0.74), `management` ≈ `manager` (0.60), `docker` ≈ `dockerized`. `java` vs `javascript` is only 0.47, so it doesn't count.
- **Bug fixed:** the stemmer cut `node.js` to `node.j`. It now leaves words with dots or symbols alone.

**Library swap:** `pdf-parse` 1.1.1 is gone. Its bundled 2018 pdf.js failed on about 1 in 8 valid PDFs with "bad XRef entry", which explains the "flaky" first run in Phase 21. `PdfTextService` now uses Mozilla's `pdfjs-dist` 3.11 legacy build, which is CommonJS, so Jest still works. A regression test parses 30 PDFs. At startup pdf.js prints a warning that `canvas` is missing; that only matters for drawing pages, not for reading text.

**Why not real embeddings?** The roadmap suggested `@huggingface/transformers`. It downloads a model of tens of MB at first use, needs network access to Hugging Face, and is ESM-only (the same Jest trouble as before). Trigram cosine teaches the same maths (vectors, dot product, cosine) and runs offline in microseconds. The cost is that it finds *spelling* neighbours, not *meaning* neighbours. FRD ATS-03 is marked Partial for that reason.

## Questions to answer in your own words

1. Write out the trigram vectors for `react` and `reactive` and compute their cosine by hand. Should "reactive" earn half credit for "React"? What does that tell you about the 0.55 threshold?
2. Cosine similarity ignores vector length and Euclidean distance doesn't. For word trigram vectors, give an example where the two would rank a pair of words differently. Which is right here, and why?
3. A real embedding model would put `kubernetes` close to `container orchestration` and `PostgreSQL` close to `MySQL`. Trigrams can't. Name one case where the embedding is *more* fair to the candidate, and one where it could be *less* fair or misleading.
4. A weight cap of 3 means a word repeated 10 times counts like one repeated 3 times. Pick a job ad you know and argue for a cap of 1 (plain count), 3, or none.
5. The service checks the plan (`getEffectivePlan`) to decide `semantic`, and the guard also checks the plan. Why is the second check not redundant? What would go wrong if the frontend sent `semantic: true` and the server trusted it?
6. `AtsResult` stores the score and keywords but not the resume or the full job description. Give two reasons, one about privacy and one about storage. What feature would need the job text kept?
7. The pdf-parse bug failed the same bytes in one pass and passed them in another. How did the stress scripts narrow it down, and why was swapping the library a better fix than retrying the parse?

## Try it yourself

- Upload your own resume at http://localhost:5173/ats with a real job ad, then check the dashboard
- Set your role to PRO in `npx prisma studio` and analyze again: look for the blue "similar words" chips
- Add a synonym to `SYNONYMS` (for example `tf` → `tensorflow`) and write a test for it
