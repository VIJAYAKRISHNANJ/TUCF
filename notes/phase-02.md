# Phase 2 — Database up (Docker + PostgreSQL + Prisma)

## Questions to answer in your own words

1. A Docker **image** vs a **container** vs a **volume** — what is each? What happens to the data if you run `docker compose down`, and what if you run `docker compose down -v`?
2. Open `Backend/prisma/schema.prisma`. Which field is the **foreign key** linking `SavedJob` to `User`? What would happen if you deleted a user who still has saved jobs? (Hint: there is no `onDelete` rule.)
3. Open the 6 folders in `Backend/prisma/migrations/`. Why does Prisma keep every migration instead of only the final schema? Why must you **never edit** a migration that has already run?
4. `migrate dev` vs `migrate deploy` — which one belongs on a production server, and why?

## Try it yourself

- `docker ps` — is `tucf-postgres` healthy?
- `docker exec -it tucf-postgres psql -U tucf -d tucf` then `\dt` (list tables), `\d "User"` (describe a table), `\q` (quit)
- `npx prisma studio` — add a user row by hand, then find it again with `SELECT * FROM "User";` in psql
