# TUCF — Career Development Platform

A full-stack career platform: job search, saved and applied jobs, a resume builder with PDF export, an ATS resume analyzer, a public portfolio, career roadmaps, and paid plans through Razorpay (test mode).

| Part | Stack | Folder |
|---|---|---|
| Backend | NestJS, Prisma, PostgreSQL, JWT auth, Swagger | [Backend/](Backend/) |
| Frontend | React, Vite, Tailwind CSS | [Frontend/](Frontend/) |

The project is being built in 30 phases, each with Build, Learn and Test steps: see [ROADMAP.md](ROADMAP.md).

## Getting started

### Database (Docker)

Needs [Docker Desktop](https://www.docker.com/products/docker-desktop/) running.

```bash
cp .env.example .env    # set POSTGRES_PASSWORD
docker compose up -d    # PostgreSQL 17 on localhost:5433
```

### Backend

```bash
cd Backend
cp .env.example .env    # use the same password in DATABASE_URL
npm install
npx prisma migrate deploy
npm run start:dev
```

- API: http://localhost:3000
- API docs (Swagger): http://localhost:3000/api

### Frontend

```bash
cd Frontend
npm install
npm run dev
```

- App: http://localhost:5173 (start the backend first; the home page shows "API: online")
- The app calls the API as `/api/...`; Vite forwards those calls to http://localhost:3000 without the `/api` prefix
- `npm run build` type-checks and builds to `dist/`; `npm run lint` runs ESLint
