# Phase 16 — Plans UI

**Result:** `/pricing` shows the Free / Starter / Pro table from the FRD, with "Your plan" or "Your trial" marked and test upgrade buttons (no payment yet). The navbar badge reads "Starter trial · 2 days left", "Pro · 30 days left" or "Free · Upgrade". `FeatureGate` shows an **Upgrade required** screen instead of a paid tool. After an upgrade the badge and the gates change at once, without logging in again.

## Questions to answer in your own words

1. The browser hides paid features, but the server's `PlanGuard` still checks every request. Why is hiding in the browser **not** security? How would a Free user get past it?
2. Then why hide at all? Name two things it gives the user.
3. `hasPlan` exists twice: in `Backend/src/common/plans.ts` and `Frontend/src/plans/plans.ts`. What goes wrong if they disagree? How could a project share one copy?
4. The badge counts days with `Math.ceil`. A trial ends in 1 hour: what does it show, and why is that better than "0 days left"?
5. After `upgrade()`, the app calls `refresh()` and `refreshUser()`. What would the user see if it called neither? Why doesn't the user need a new token?
6. A trial user is `FREE` in the database but `STARTER` in `plan`. Which one decides whether "Upgrade to Starter" is shown, and why?
7. Conditional rendering: find three different ways this phase shows or hides something (`&&`, ternary, early `return`).

## Try it yourself

- Open `/ats` as a new user (trial), then set `subscriptionEnd` to yesterday in `npx prisma studio` and reload
- Upgrade from the Plans page and watch the badge
