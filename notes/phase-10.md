# Phase 10 — Saved and applied jobs, done right

**Result:** The database allows one saved and one applied row per user per job (`@@unique([userId, jobId])`). A repeat gives **409**, caught from Prisma's `P2002` error. `DELETE /jobs/saved/:jobId` removes only your own row. Rows now store `location` and `redirectUrl`, and deleting a user deletes their rows (`onDelete: Cascade`).

## Questions to answer in your own words

1. The old `applyJob` first ran `findFirst` and then `create`. Two clicks arriving at the same moment could still make two rows. Explain why, and why a unique constraint in the database can't be beaten that way.
2. The migration deletes existing duplicates **before** adding the unique index. What would happen on a real database that already has duplicates if it didn't?
3. Bob tries to delete Alice's saved job and gets **404**, not 403. Why is "not found" the safer answer?
4. `deleteMany({ where: { userId, jobId } })` instead of `delete({ where: { id } })`: how does putting `userId` in the `where` stop one user touching another's data?
5. What does `onDelete: Cascade` do, and why does a "delete my account" feature need it?
6. `redirectUrl` must start with `http://` or `https://`. What could a stored `javascript:` link do when the web app shows it as a link?
7. Look at `migration.sql`. Which lines did Prisma write, and which did we add by hand? Why couldn't Prisma write the dedupe step itself?

## Try it yourself

- In Swagger, save the same job twice and read the 409
- In `npx prisma studio`, look at the new columns on `SavedJob`
