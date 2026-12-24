/** One template in GET /roadmaps, with the user's progress. */
export type RoadmapSummary = {
  slug: string;
  title: string;
  description: string;
  totalSteps: number;
  doneSteps: number;
  progress: number;
  started: boolean;
};

export type RoadmapStep = {
  id: string;
  position: number;
  title: string;
  description: string;
  done: boolean;
};

/** GET /roadmaps/:slug, and the answer to start and tick requests. */
export type Roadmap = Omit<RoadmapSummary, 'started'> & {
  started: boolean;
  startedAt: string | null;
  steps: RoadmapStep[];
};

/** Same rounding as the server. */
export const percent = (done: number, total: number) => (total ? Math.round((done / total) * 100) : 0);
