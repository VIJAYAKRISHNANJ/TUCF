# Phase 29 — Docker and deployment

**Result:** the whole app runs in containers with one command:

```bash
docker compose --profile app up -d --build     # http://localhost:8080
```

| Container | Image | What it does |
|---|---|---|
| `tucf-postgres` | `postgres:17-alpine` | The database (also used for everyday development on port 5433) |
| `tucf-backend` | `Backend/Dockerfile` | Applies migrations and the seed, then starts the API. Has no public port. |
| `tucf-frontend` | `Frontend/Dockerfile` | nginx: serves the built web app and forwards `/api/*` to the API |

**Backend image** (multi-stage):
1. Build with all the tools.
2. `npm prune --omit=dev --omit=optional` keeps only what the server needs. That also drops `canvas` and the old `tar` from the audit.
3. Copy that into a clean `node:24-slim`, which runs as the `node` user, not root.
4. A `HEALTHCHECK` calls `/health`.

`docker-entrypoint.sh` runs `prisma migrate deploy`, then the seed, then `exec node dist/src/main.js`. With `exec`, `docker stop` reaches Node and the shutdown is graceful. `set -e` stops the start if a migration fails.

**Frontend image:** Vite builds static files, and `nginx:1.27-alpine` serves them:
- Every unknown path returns `index.html` (single-page app routing).
- Hashed assets are cached for a year.
- Security headers are added and the version banner is hidden.
- Uploads up to 3 MB are allowed (resume PDFs are 2 MB at most).

**Changes the containers needed:**
- **`TRUST_PROXY`:** behind nginx, every request seems to come from nginx's address, so all visitors would share one rate limit. `TRUST_PROXY=1` makes the API read the real address from `X-Forwarded-For`. Only turn it on behind a proxy, or anyone can fake that header.
- **`dotenv`** moved to `dependencies`, because `prisma.config.ts` imports it when migrations run in production.
- **`.gitattributes`** keeps `*.sh` files LF. A Windows checkout with CRLF would break the entrypoint inside Linux.
- **`.dockerignore`** keeps `.env`, `node_modules` and `dist` out of the images. Secrets come from `env_file` at run time and never enter an image.

**Deploying:** [docs/DEPLOY.md](../docs/DEPLOY.md) covers a VPS with Docker, Caddy for HTTPS, secrets in `chmod 600` files on the server, the Razorpay webhook URL, releases and backups. **The live deployment waits for you to choose a host and a domain.**

## Questions to answer in your own words

1. An *image* and a *container*: which one holds your code, and which one holds the running process and its changes? What happens to a file the API writes inside its container when you run `docker compose up --build` again?
2. Why two stages in the backend Dockerfile? Roughly what would be in the image if it were one stage, and why does that matter for size and security?
3. The API container has no `ports:` entry. How does nginx still reach it? What would publishing port 3000 add, apart from risk?
4. Migrations run on every start of the API. Why is `migrate deploy` safe to repeat? What happens with two API containers starting at the same moment?
5. `.dockerignore` lists `.env`. Describe exactly how a secret would leak if it didn't, even though the Dockerfile never mentions `.env`. (Hint: `COPY . .` and image layers.)
6. Secrets are set on the server, not in git. Compare `env_file` with your host's secrets manager. Which is easier, which is safer, and what does each protect against?
7. HTTPS: what does Caddy (or Let's Encrypt) prove to the browser, and why does HSTS from helmet only work once HTTPS is set up?

## Try it yourself

- `docker compose --profile app up -d --build`, open http://localhost:8080, then `docker compose logs backend`
- `docker inspect --format '{{.State.Health.Status}}' tucf-backend`
- `docker compose stop backend`: the site loads but its API calls fail. `/api/health` returns 502 from nginx.
