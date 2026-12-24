import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '../components/Alert';
import { api } from '../lib/api';
import { messageOf } from '../lib/errors';
import { ProgressBar } from '../roadmaps/ProgressBar';
import type { RoadmapSummary } from '../roadmaps/types';

export function RoadmapsPage() {
  const [roadmaps, setRoadmaps] = useState<RoadmapSummary[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<RoadmapSummary[]>('/roadmaps')
      .then((res) => setRoadmaps(res.data))
      .catch((e: unknown) => setError(messageOf(e)));
  }, []);

  if (error) return <Alert>{error}</Alert>;
  if (!roadmaps) return <p className="text-slate-500">Loading…</p>;

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold">Career roadmaps</h1>
        <p className="text-slate-500">Pick a path and tick off each step as you learn it. Starter includes one active roadmap; Pro has no limit.</p>
      </div>
      <ul className="grid gap-4 md:grid-cols-3">
        {roadmaps.map((r) => (
          <li key={r.slug}>
            <Link
              to={`/roadmaps/${r.slug}`}
              className="flex h-full flex-col gap-3 rounded-xl border border-slate-200 p-5 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-900"
            >
              <span className="flex items-center justify-between gap-2">
                <span className="text-lg font-semibold">{r.title}</span>
                {r.started && (
                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                    Active
                  </span>
                )}
              </span>
              <span className="flex-1 text-sm text-slate-500">{r.description}</span>
              <ProgressBar value={r.progress} label={`${r.title} progress`} />
              <span className="text-sm text-slate-500">
                {r.doneSteps} of {r.totalSteps} steps · {r.progress}%
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
