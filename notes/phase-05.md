# Phase 5 — Input validation

**Result:** bad input now gets a clear `400 Bad Request` before it reaches any service.

```json
POST /auth/register  {"email":"abc","password":"1"}
→ 400 {"message":["name is required", "email must be a valid email address",
                  "password must be at least 8 characters", ...]}
```

## Questions to answer in your own words

1. A DTO used to be just `email: string;`. Why didn't that stop `"abc"` from being saved? (Hint: TypeScript types disappear when the code is compiled to JavaScript. What still exists at runtime?)
2. What does `ValidationPipe` do with a request, step by step? What do `whitelist: true` and `transform: true` each add?
3. The e2e test registers with an extra field `role: "PRO"` and checks the user is still FREE. What attack does `whitelist` protect against? (Look up **mass assignment**.)
4. The pipe is registered with `APP_PIPE` in `app.module.ts`, not `app.useGlobalPipes()` in `main.ts`. Why does that matter for tests?
5. Register requires 8+ characters, but login accepts any non-empty password. Why not check the length at login too?
6. Why is the password capped at **72** characters? (Look up bcrypt's input limit.)
7. Lint dropped from about 400 problems to 79 after adding `.prettierrc`. What is the difference between Prettier and ESLint?

## Try it yourself

- In Swagger (`/api`), send `POST /auth/register` with `{"email":"x"}` and read every message
- Add `@Matches(/[0-9]/, { message: 'password must contain a number' })` to `RegisterDto.password`, run `npm test`, then decide whether to keep it
