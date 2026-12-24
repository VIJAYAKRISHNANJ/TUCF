export type PortfolioProject = { name: string; description?: string; url?: string };
export type PortfolioLink = { label: string; url: string };

/** What GET /portfolio/public/:slug returns. */
export type PublicPortfolio = {
  slug: string;
  displayName: string;
  headline: string;
  bio: string;
  projects: PortfolioProject[];
  links: PortfolioLink[];
};

/** What the owner gets from GET and PUT /portfolio. */
export type Portfolio = PublicPortfolio & { views: number; updatedAt: string };

/** Same rule as the server: lower-case letters, digits and single hyphens. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A slug suggestion from a name: "Asha Rao" -> "asha-rao". */
export function slugify(name: string) {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

/** Only http(s) links are ever rendered as links (the server checks this too). */
export function safeHref(url: string | undefined) {
  return url && /^https?:\/\//i.test(url) ? url : undefined;
}
