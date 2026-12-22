# Phase 6 — Testing foundation

**Result:** 31 unit + 20 e2e tests pass. E2E tests now use their own `tucf_test` database, emptied before every run; `auth.service.ts` is 100% covered.

## Questions to answer in your own words

1. `auth.service.spec.ts` (unit) and `test/auth.e2e-spec.ts` (e2e) both test login. What does each one prove that the other cannot?
2. In the unit test, `prisma.user.findUnique` is a `jest.fn()`. What does `mockResolvedValue(null)` make it do, and which branch of `login()` does that test?
3. Why must e2e tests never run on your development database? What would go wrong if `global-setup.ts` truncated `tucf`?
4. The guard rejects `tucf_testing` but accepts `tucf_test`. Why check `endsWith('_test')` rather than `includes('test')`?
5. Jest sets `NODE_ENV=test`. Follow it through `app.module.ts`: how does the app end up connecting to `tucf_test` instead of `tucf`?
6. 100% line coverage of `auth.service.ts` — does that mean it has no bugs? What can coverage NOT tell you?
7. Find **Arrange, Act, Assert** in the test "stores a bcrypt hash (never the password) and a 2-day trial".

## Try it yourself

- `npm run test:cov`, then open `coverage/lcov-report/index.html` in a browser and find the red lines in `jobs.service.ts`
- Change the trial in `auth.service.ts` from `+ 2` days to `+ 3`, run `npm test`, read which test fails and why, then undo it
