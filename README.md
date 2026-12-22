# TUCF — Career Development Platform

A full-stack career platform: job search, saved and applied jobs, subscription plans, and (in progress) a resume builder, ATS resume analyzer, portfolio and career roadmap.

| Part | Stack | Folder |
|---|---|---|
| Backend | NestJS, Prisma, PostgreSQL, JWT auth, Swagger | [Backend/](Backend/) |
| Frontend | React, Vite, Tailwind CSS | [Frontend/](Frontend/) |

The project is being built in 30 phases, each with Build, Learn and Test steps: see [ROADMAP.md](ROADMAP.md).

## Getting started

### Backend

```bash
cd Backend
cp .env.example .env    # then fill in the values
npm install
npx prisma migrate dev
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

- App: http://localhost:5173

> The frontend source (`src/`) is not in the repository yet; it is rebuilt in Phase 12 of the roadmap.
