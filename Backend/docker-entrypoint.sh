#!/bin/sh
# Runs when the API container starts. Stops at the first failure (set -e), so
# the server never starts against a database with missing migrations.
set -e

echo "Applying database migrations..."
npx prisma migrate deploy

echo "Seeding roadmap templates (safe to run again)..."
node dist/prisma/seed.js

echo "Starting the API..."
# exec: the server replaces this shell, so `docker stop` (SIGTERM) reaches it
# and graceful shutdown runs.
exec node dist/src/main.js
