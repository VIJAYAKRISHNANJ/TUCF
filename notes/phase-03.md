# Phase 3 — Backend runs (NestJS)

## Questions to answer in your own words

1. Open `src/app.module.ts`. What do `imports`, `controllers` and `providers` each mean in a NestJS module?
2. `AuthService` has `constructor(private prisma: PrismaService, private jwtService: JwtService)` but nothing ever calls `new AuthService(...)`. Who creates it, and how does it get those two objects? (This is **dependency injection**.)
3. The two auth tests failed with "Nest can't resolve dependencies of the AuthService". The fix gave the test fake versions with `{ provide: PrismaService, useValue: {...} }`. Why is a fake better than the real database in a unit test?
4. Follow one request through the code: `GET /subscription/status` with a token. Which runs first: the guard (`JwtAuthGuard`), `JwtStrategy.validate()`, the controller or the service? Where does `req.user` come from?
5. Why did `npm run start:prod` look in the wrong folder? (Hint: what is outside `src/` that the build also compiles?)

## Try it yourself

- `npm run start:dev`, then open http://localhost:3000/api and use **Authorize** in Swagger with a token from `POST /auth/login`
- Call `GET /dashboard` as a new user and see the 403 — that is the trial bug fixed in Phase 8
- Break a test on purpose (`expect(service).toBeUndefined()`), run `npm test`, read the failure, then undo it
