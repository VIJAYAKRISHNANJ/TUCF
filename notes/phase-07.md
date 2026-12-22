# Phase 7 — Auth hardening

**Result:** `GET /auth/me` works; emails are case-insensitive; the 6th login attempt in a minute gets `429`; tampered, expired and deleted-user tokens get `401`. 31 unit + 29 e2e tests pass.

## Questions to answer in your own words

1. Log in, copy the `access_token`, and paste it into https://jwt.io. Name the three parts. Which part can anyone read, and which part proves the server made the token?
2. The test "rejects a tampered token" changes `role` to `PRO` in the payload but keeps the old signature. Why does the server notice? Why is it still important never to put secrets in a JWT payload?
3. `/auth/me` returns data loaded fresh from the database in `JwtStrategy.validate()`, not the token's contents. What goes wrong if you trust the token's `role` instead? (Hint: what if the plan changes or the user is deleted?)
4. bcrypt hashes the same password differently every time. What is a **salt**, and where is it stored? Then why can `bcrypt.compare` still check a password?
5. The rate limit counts per IP address and is kept in memory. Name two weaknesses of that. (Think: several servers; many attackers' IPs.)
6. Why lower-case emails in the DTO **and** run a migration? What would break for an existing user named `Asha@Mail.com` without the migration?
7. Why must wrong-email and wrong-password give the exact same message?

## Try it yourself

- In Swagger, call `POST /auth/login` 6 times quickly with a wrong password and watch the 6th
- Register `You@Example.COM`, then look at the `User` table in `npx prisma studio`
