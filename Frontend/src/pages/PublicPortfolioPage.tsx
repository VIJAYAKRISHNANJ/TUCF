import { ExternalLink } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { messageOf, statusOf } from '../lib/errors';
import { usePageMeta } from '../lib/usePageMeta';
import { safeHref, type PublicPortfolio } from '../portfolio/types';

/** Anyone's portfolio at /p/:slug. No login needed. */
export function PublicPortfolioPage() {
  const { slug = '' } = useParams();
  const [portfolio, setPortfolio] = useState<PublicPortfolio | null>(null);
  const [error, setError] = useState('');
  // Every load counts a view on the server. React's StrictMode runs effects
  // twice in development; this ref makes sure one visit is one request.
  const requested = useRef<string | null>(null);

  useEffect(() => {
    if (requested.current === slug) return;
    requested.current = slug;
    api
      .get<PublicPortfolio>(`/portfolio/public/${encodeURIComponent(slug)}`)
      .then((res) => setPortfolio(res.data))
      .catch((e: unknown) =>
        setError(statusOf(e) === 404 ? 'There is no portfolio at this address.' : messageOf(e)),
      );
  }, [slug]);

  usePageMeta(
    portfolio ? `${portfolio.displayName} — Portfolio` : null,
    portfolio ? portfolio.headline || portfolio.bio.slice(0, 155) : '',
  );

  if (error) {
    return (
      <section className="space-y-2 py-16 text-center">
        <h1 className="text-2xl font-bold">Portfolio not found</h1>
        <p className="text-slate-500">{error}</p>
      </section>
    );
  }
  if (!portfolio) return <p className="text-slate-500">Loading…</p>;

  return (
    <article className="mx-auto max-w-3xl space-y-10 py-6">
      <header className="space-y-2">
        <h1 className="text-4xl font-bold">{portfolio.displayName}</h1>
        {portfolio.headline && <p className="text-xl text-slate-500">{portfolio.headline}</p>}
        {portfolio.links.length > 0 && (
          <ul className="flex flex-wrap gap-3 pt-2">
            {portfolio.links.map((link) => (
              <li key={link.url + link.label}>
                <a
                  href={safeHref(link.url)}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex items-center gap-1 text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  {link.label} <ExternalLink size={14} aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        )}
      </header>

      {portfolio.bio && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">About</h2>
          {/* Plain text in React is escaped, so a bio can't inject HTML. */}
          <p className="whitespace-pre-line text-slate-700 dark:text-slate-300">{portfolio.bio}</p>
        </section>
      )}

      {portfolio.projects.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Projects</h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {portfolio.projects.map((project, i) => (
              <li key={i} className="space-y-1 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <h3 className="font-semibold">
                  {safeHref(project.url) ? (
                    <a href={safeHref(project.url)} target="_blank" rel="noopener noreferrer nofollow" className="hover:underline">
                      {project.name}
                    </a>
                  ) : (
                    project.name
                  )}
                </h3>
                {project.description && <p className="text-sm text-slate-500">{project.description}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
