# Phase 13 — Login and register UI

**Result:** You can sign up, log in, reload and stay logged in, and log out. `AuthContext` holds the user. `ProtectedRoute` sends logged-out visitors to `/login` and brings them back after. The axios client adds `Authorization: Bearer …` to every call and logs you out when the API answers 401. Vitest and React Testing Library run 9 tests.

## Questions to answer in your own words

1. The login form is **controlled**: each input's `value` comes from state and `onChange` updates it. What would an uncontrolled form look like, and why is controlled easier to validate?
2. The token is kept in `localStorage`. Name one attack that can read it. Name the alternative (httpOnly cookie) and one new problem it brings (hint: CSRF).
3. On reload, `AuthContext` doesn't trust the saved token: it calls `GET /auth/me` first. What would go wrong if it just decoded the token in the browser?
4. Why is `status` three values (`loading`, `authenticated`, `anonymous`) instead of a true/false `isLoggedIn`? What does `ProtectedRoute` show during `loading`, and what bug happens without it?
5. The 401 interceptor fires a window event instead of calling `logout()` directly. Why can't `api.ts` import the context?
6. Why is the password checked in the browser (`validation.ts`) **and** on the server? Which one is the real protection?
7. The tests mock `../lib/api`. What does that let you test without a backend, and what can't such a test catch?

## Try it yourself

- Sign up, then in DevTools → Application → Local Storage delete `tucf_token` and click Dashboard
- Log in with a wrong password 6 times and read the message
- `npm test` in `Frontend`
