# Phase 4 — One shared Prisma connection

**Result:** database connections opened by the API went from **3 → 1**.

## Questions to answer in your own words

1. Before this phase, `PrismaService` was in the `providers` list of 4 modules. Why does that make Nest create 4 separate objects instead of sharing one? (Hint: a provider belongs to the module that lists it.)
2. What does `@Global()` on `PrismaModule` do? Why do `AuthModule`, `JobsModule` and `SubscriptionModule` no longer need to import anything to use `PrismaService`?
3. Each `PrismaService` creates a `pg` **Pool**. What is a connection pool, and why is opening too many connections a problem for PostgreSQL? (Look up `max_connections`.)
4. Only 3 connections showed up before, not 4. Why did the copy in `AppModule` never connect? (Hint: which code ever used it?)
5. The new test `src/prisma-module.spec.ts` uses `toBe` instead of `toEqual`. What is the difference, and why does this test need `toBe`?
6. `onModuleDestroy()` now closes the pool. When does Nest call it? (Look up `app.close()` and `enableShutdownHooks()` — Phase 27 uses this.)

## Try it yourself

- Start the API, use a few endpoints, then run:
  `docker exec tucf-postgres psql -U tucf -d tucf -c "select pid, state, query from pg_stat_activity where datname='tucf';"`
- Put `PrismaService` back into `JobsModule`'s `providers`, run `npm test`, and watch `prisma-module.spec.ts` fail. Then undo it.
