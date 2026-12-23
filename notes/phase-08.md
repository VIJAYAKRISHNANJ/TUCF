# Phase 8 — Plans and guards

**Result:** One plan rule, `getEffectivePlan()` in `src/common/plans.ts`, decides what a user can use. A FREE user inside the 2-day trial counts as STARTER. `@RequirePlan('STARTER')` protects ATS, resume export, portfolio and roadmap. The dashboard is open to every logged-in user. 54 unit + 45 e2e tests pass.

## Questions to answer in your own words

1. `@RequirePlan('STARTER')` is built with `applyDecorators(SetMetadata(...), UseGuards(...))`. Where is the string `'STARTER'` actually stored, and how does `PlanGuard` find it at request time? Why can't the guard simply receive it as a constructor argument?
2. The guard uses `reflector.getAllAndOverride(key, [handler, class])`. If the controller class says `@RequirePlan('STARTER')` and one method says `@RequirePlan('PRO')`, which wins and why? When would you want `getAllAndMerge` instead?
3. We chose "trial = FREE role with a future `subscriptionEnd`" instead of adding a `TRIAL` role to the enum. Give one advantage and one drawback of each option. (Think: migrations, upgrade logic, reports like "how many trials converted?")
4. A STARTER user's plan expired 1 minute ago, but nothing has reset their `role` in the database yet. Why does the guard still refuse them? What would go wrong if the guard only looked at `role`?
5. Before this phase the expiry check was copied into `SubscriptionGuard`, `ResumeController` and `SubscriptionService`, and the copies disagreed. Name the bug that caused. What is the general name for the principle we applied?
6. `getEffectivePlan(user, now)` takes `now` as a parameter with a default. Why does that make it easier to test? What would a test have to do otherwise?
7. Guards run in order: `JwtAuthGuard`, then `PlanGuard`. What status does a request with no token get, and why is it 401 and not 403? What's the difference between the two codes?

## Try it yourself

- Register a new user in Swagger and call `GET /subscription/status`: note `role` vs `plan` vs `isTrial`
- In `npx prisma studio`, set that user's `subscriptionEnd` to yesterday, then call `POST /ats/analyze` again (the token still works; the answer changes)
- Add `@RequirePlan('PRO')` to a route temporarily and check that a trial user now gets 403
