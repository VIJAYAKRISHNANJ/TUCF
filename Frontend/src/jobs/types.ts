/** One job as GET /jobs/search returns it. */
export type Job = {
  id: string;
  title: string;
  company: string;
  location: string;
  redirectUrl: string;
};

export type SearchResponse = {
  jobs: Job[];
  page: number;
  hasMore: boolean;
  total: number;
  usedFallbackWithoutWhere: boolean;
};
