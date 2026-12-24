# Phase 24 — Career roadmap

**Result:** three roadmap templates (Frontend Developer, Data Analyst, Backend Developer), 10 steps each, come from a **seed**. A user starts one, ticks steps off, and sees a percentage on the roadmap and on the dashboard. Starter (and trial) users can have **1 active** roadmap; Pro has no limit (FRD section 4). Stopping a roadmap clears its ticks and frees the slot.

**Data model** (migration `20261224150000_add_roadmaps`):
- `Roadmap` 1 → many `RoadmapStep`. This is the one-to-many relation. `@@unique([roadmapId, position])` keeps the order unique.
- `UserRoadmap`: who started what, `@@unique([userId, roadmapId])`.
- `StepProgress`: a done step. Its primary key is the pair `(userId, stepId)`, so a step can only be "done" once per user.

**Seeding:** `npx prisma db seed` runs `prisma/seed.ts` (configured in `prisma.config.ts`). `seedRoadmaps()` upserts by slug and by (roadmap, position), so running it twice changes nothing. The e2e global setup seeds `tucf_test` too.

**API** (the old `POST /roadmap/generate` stub is gone):
| Route | Who | What |
|---|---|---|
| `GET /roadmaps` | logged in | templates with your progress |
| `GET /roadmaps/:slug` | logged in | steps in order, each `done` or not |
| `POST /roadmaps/:slug/start` | Starter+ | start (again is fine); a 2nd on Starter is 403 |
| `DELETE /roadmaps/:slug/start` | logged in | stop and clear ticks (204) |
| `PUT /roadmaps/:slug/steps/:stepId` `{done}` | Starter+ | tick or un-tick; 409 if not started, 404 if the step is from another roadmap |

**Dashboard progress** = done steps ÷ all steps, over every started roadmap. With one roadmap, 3 of 10 is 30%.

**Frontend:** `/roadmaps` (cards with progress bars) and `/roadmaps/:slug` (a checklist). Ticks are **optimistic**: they show at once and are undone if the server refuses. `PlaceholderPage` is gone because every tool page now exists. The Vitest timeout went up to 15 s, because typing tests sometimes passed 5 s on a busy machine.

## Questions to answer in your own words

1. `StepProgress` has no `id` column; its key is `(userId, stepId)`. What does that guarantee that an `id` plus a unique index would also guarantee? Why might you still add an `id` later?
2. Ticking uses `upsert` and un-ticking uses `deleteMany`, so sending the same request twice gives the same result. Why does that matter for a checkbox on a flaky mobile connection?
3. The Starter limit is checked with `count` then `upsert`. Describe how two "start" requests sent at the same moment could both pass. How would you close that gap: a transaction, a database constraint, or something else?
4. Dashboard progress averages *steps*, not roadmaps. With one roadmap at 100% (10 steps) and another at 0% (20 steps), what does it show? Is that what a user expects? Suggest a better number.
5. The seed upserts templates by `slug`. What happens to users' ticks if you rename a step's title? If you insert a new step at position 2? Which change is safe and which needs a migration plan?
6. Seed data (templates) and test data (users) are treated differently by the e2e setup: one is seeded, the other truncated. Why must templates not be created inside each test file?
7. Reading roadmaps needs only a login, but starting and ticking need Starter. Why does it make sense for an expired user to still *see* their progress? What would the FRD say (PLAN-03)?

## Try it yourself

- `npx prisma db seed` twice, then `npx prisma studio` → `RoadmapStep`: still 30 rows
- Start Frontend Developer, tick 3 steps, open the dashboard
- Try to start a second roadmap on a trial account and read the message
