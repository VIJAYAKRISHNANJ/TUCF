# Deploying TUCF

The same `docker-compose.yml` that runs the whole app locally (`--profile app`) can run it on one Linux server. This guide uses any VPS with Docker, for example Hostinger, DigitalOcean, Hetzner or AWS Lightsail, plus **Caddy** for HTTPS.

## 1. Before you start

- A Linux server with Docker and the Compose plugin, ports 80 and 443 open, and SSH access.
- A domain, for example `tucf.example`, with an **A record** pointing at the server's IP address.
- Your keys: a fresh `JWT_SECRET`, Adzuna keys, and Razorpay keys (test keys until you are ready for real money).

## 2. Put the code and secrets on the server

```bash
git clone https://github.com/VIJAYAKRISHNANJ/TUCF.git
cd TUCF
cp .env.example .env                    # a strong POSTGRES_PASSWORD
cp Backend/.env.example Backend/.env    # JWT_SECRET, Adzuna, Razorpay...
chmod 600 .env Backend/.env             # only your user can read them
```

Secrets live only in these two files on the server. They are never in git, in the images or in the CI logs.

In `docker-compose.yml`, set these values under `backend.environment` (or override them in a `docker-compose.override.yml`):

```yaml
CORS_ORIGINS: https://tucf.example
APP_URL: https://tucf.example
```

Also remove the `ports: "5433:5432"` line from `postgres`, so the database is not reachable from the internet.

## 3. HTTPS in front

Add a Caddy service to `docker-compose.override.yml` on the server. Caddy gets and renews Let's Encrypt certificates by itself:

```yaml
services:
  caddy:
    image: caddy:2
    profiles: ["app"]
    restart: unless-stopped
    ports: ["80:80", "443:443"]
    command: caddy reverse-proxy --from tucf.example --to frontend:80
    volumes: [caddy_data:/data]
  frontend:
    ports: !reset []        # only Caddy is public
volumes:
  caddy_data:
```

Caddy also adds a proxy hop, so set `TRUST_PROXY: "2"` for the backend (Caddy → nginx → API).

## 4. Start it

```bash
docker compose --profile app up -d --build
docker compose logs -f backend          # watch the first start
```

When the API container starts, it runs `prisma migrate deploy` and then the seed, and only then starts the server. A failed migration stops it, so the app never runs against a half-migrated database.

Check that it works:

```bash
curl https://tucf.example/api/health    # {"status":"ok","checks":{"database":"up"}}
```

Then, in a browser: register, search for a job, save it.

## 5. Payments webhook

In the Razorpay Dashboard (Test Mode), go to Webhooks and add one:
- URL: `https://tucf.example/api/payments/webhook`
- Event: `payment.captured`
- Secret: the same value as `RAZORPAY_WEBHOOK_SECRET`

## 6. Releasing a new version

```bash
git pull
docker compose --profile app up -d --build   # migrations run on start
```

`docker compose` stops the old API with SIGTERM. Graceful shutdown lets requests already in progress finish first.

## 7. Backups

Run a nightly dump, for example from cron:

```bash
docker exec tucf-postgres pg_dump -U tucf tucf | gzip > /backups/tucf-$(date +%F).sql.gz
```

Copy the dumps off the server, and try a restore once so you know it works.

## Checklist

- [ ] `.env` files are `chmod 600`, and the database port is not public
- [ ] `https://…/api/health` answers 200
- [ ] register → search → save works on the live URL
- [ ] `docker compose logs backend` shows "Applying database migrations…" and no errors
- [ ] Razorpay test payment upgrades a plan
- [ ] Backups run, and a restore was tested
