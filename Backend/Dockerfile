# TUCF API image (Phase 29). Two stages: build with all tools, then copy only
# what the server needs into a small runtime image.

# ---- build ----
FROM node:24-slim AS build
WORKDIR /app
# Prisma's migration engine needs OpenSSL.
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
# --omit=optional skips `canvas` (an optional pdf.js add-on that needs build
# tools and pulls in the old `tar`; text extraction doesn't use it).
RUN npm ci --omit=optional

COPY . .
RUN npx prisma generate && npm run build

# Keep production packages only, then generate the client again (pruning can
# remove it).
RUN npm prune --omit=dev --omit=optional && npx prisma generate

# ---- runtime ----
FROM node:24-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production

COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json prisma.config.ts docker-entrypoint.sh ./
COPY --chown=node:node prisma ./prisma

# Never run as root inside the container.
USER node
EXPOSE 3000

# Docker marks the container unhealthy when /health stops answering 200.
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://localhost:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["sh", "docker-entrypoint.sh"]
