import type { PrismaClient } from '@prisma/client';

type Template = {
  slug: string;
  title: string;
  description: string;
  steps: [title: string, description: string][];
};

/** The starter roadmaps (FRD ROAD-01). Ten steps each. */
export const ROADMAP_TEMPLATES: Template[] = [
  {
    slug: 'frontend-developer',
    title: 'Frontend Developer',
    description: 'From HTML basics to shipping a tested React app.',
    steps: [
      ['HTML and accessibility', 'Semantic tags, forms, labels, headings and alt text.'],
      ['CSS layout', 'Box model, flexbox, grid and responsive design with media queries.'],
      ['JavaScript basics', 'Types, functions, arrays, objects, the DOM and events.'],
      ['Async JavaScript', 'Promises, async/await and fetch; handling errors and loading states.'],
      ['Git and GitHub', 'Commits, branches, pull requests and resolving conflicts.'],
      ['TypeScript', 'Types, interfaces, generics and strict mode.'],
      ['React fundamentals', 'Components, props, state, effects and lists with keys.'],
      ['Routing and state', 'React Router, context, and when to reach for a reducer.'],
      ['Testing', 'Unit and component tests with Vitest and Testing Library.'],
      ['Ship a project', 'Build, deploy and put a real project in your portfolio.'],
    ],
  },
  {
    slug: 'data-analyst',
    title: 'Data Analyst',
    description: 'Spreadsheets, SQL, Python and telling a story with data.',
    steps: [
      ['Spreadsheet skills', 'Formulas, lookups, pivot tables and charts.'],
      ['Statistics basics', 'Mean, median, spread, distributions and sampling.'],
      ['SQL queries', 'SELECT, WHERE, ORDER BY and LIMIT.'],
      ['SQL joins and grouping', 'JOINs, GROUP BY, HAVING and window functions.'],
      ['Python basics', 'Variables, loops, functions and notebooks.'],
      ['pandas', 'Loading, cleaning, filtering and reshaping data frames.'],
      ['Visualisation', 'Choosing the right chart; matplotlib or seaborn.'],
      ['Dashboards', 'Build an interactive dashboard in Power BI or Tableau.'],
      ['A/B tests', 'Hypotheses, significance and common mistakes.'],
      ['Case study', 'Analyse a public dataset end to end and write it up.'],
    ],
  },
  {
    slug: 'backend-developer',
    title: 'Backend Developer',
    description: 'APIs, databases and the habits that keep a service running.',
    steps: [
      ['HTTP and REST', 'Methods, status codes, headers and resource design.'],
      ['Node.js', 'Modules, the event loop, npm and environment variables.'],
      ['A web framework', 'Routing, validation and errors with NestJS or Express.'],
      ['Relational databases', 'Tables, keys, indexes and normalisation in PostgreSQL.'],
      ['An ORM', 'Models, migrations and relations with Prisma.'],
      ['Authentication', 'Password hashing, JWTs and protecting routes.'],
      ['Testing APIs', 'Unit tests and end-to-end tests against a test database.'],
      ['Caching and rate limits', 'When to cache, how long, and protecting endpoints.'],
      ['Docker', 'Images, containers and docker compose for local services.'],
      ['Deploy and monitor', 'Ship to a cloud host, read logs and add a health check.'],
    ],
  },
];

/**
 * Creates or updates every template. Safe to run again: roadmaps are matched
 * by slug and steps by (roadmap, position), and steps past the end of a
 * shortened template are removed.
 */
export async function seedRoadmaps(prisma: PrismaClient) {
  for (const template of ROADMAP_TEMPLATES) {
    const roadmap = await prisma.roadmap.upsert({
      where: { slug: template.slug },
      create: {
        slug: template.slug,
        title: template.title,
        description: template.description,
      },
      update: { title: template.title, description: template.description },
    });

    for (const [position, [title, description]] of template.steps.entries()) {
      await prisma.roadmapStep.upsert({
        where: { roadmapId_position: { roadmapId: roadmap.id, position } },
        create: { roadmapId: roadmap.id, position, title, description },
        update: { title, description },
      });
    }
    await prisma.roadmapStep.deleteMany({
      where: { roadmapId: roadmap.id, position: { gte: template.steps.length } },
    });
  }
  return ROADMAP_TEMPLATES.length;
}
