/**
 * `npx prisma db seed` runs this (see prisma.config.ts). It fills in the data
 * the app needs to work: today, the career roadmap templates.
 */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { seedRoadmaps } from './seed-roadmaps';

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  const pool = new Pool({ connectionString: url });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  try {
    const count = await seedRoadmaps(prisma);
    console.log(`Seeded ${count} roadmap templates.`);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
