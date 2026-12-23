# Phase 18 — Resume backend

**Result:** A `Resume` table: id, owner, title, a JSON `sections` column, and created/updated times. The sections are personal details, summary, education, experience, skills and projects. Five endpoints under `/resumes`: `GET` list, `POST` create, `GET /:id`, `PATCH /:id`, `DELETE /:id`. They only touch the caller's own resumes; anyone else's answers 404. Every field is validated and capped. Plan limits: Free 1, Starter or trial 3, Pro unlimited (403 past the limit).

**Decision to confirm:** these limits are the FRD's proposal (section 10 open question). They're one constant, `RESUME_LIMITS` in `resume.service.ts`.

## Questions to answer in your own words

1. Sections are one JSON column instead of `Education`, `Experience`… tables. Give two advantages for a resume builder, and one query that becomes hard (hint: "find all users who know React").
2. `PATCH` replaces the whole `sections` object. What would a "merge" PATCH do, and why is "replace" simpler for an autosaving editor?
3. Why does the list endpoint leave `sections` out? What does it save?
4. `ParseUUIDPipe` turns `/resumes/abc` into a 400 before the database is asked. What would happen without it?
5. `findFirst({ where: { id, userId } })` vs `findUnique({ where: { id } })` followed by a check of `userId`. Both are safe here. Which is harder to get wrong as the code grows, and why?
6. The plan limit is checked by counting, then creating. Two "create" clicks at the same moment could both pass the count. How bad is that here, and how could you make it exact?
7. Why does `normalizeSections` fill every missing section with `''` or `[]`? What does the web app no longer need to check?

## Try it yourself

- In Swagger (http://localhost:3000/api) create a resume, PATCH its summary, then GET it
- Create resumes until you hit your plan's limit and read the 403
