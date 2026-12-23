import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';

type ApiState = 'checking' | 'online' | 'offline';

export function HomePage() {
  const [apiState, setApiState] = useState<ApiState>('checking');

  // A quick round trip through the Vite proxy proves the web app can reach the API.
  useEffect(() => {
    let cancelled = false;
    api
      .get('/')
      .then(() => !cancelled && setApiState('online'))
      .catch(() => !cancelled && setApiState('offline'));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="space-y-6">
      <h1 className="text-4xl font-bold tracking-tight">Grow your career with TUCF</h1>
      <p className="max-w-2xl text-lg text-slate-600 dark:text-slate-300">
        Search jobs, track applications, build an ATS-friendly resume and follow a career roadmap.
      </p>
      <div className="flex gap-3">
        <Link
          to="/jobs"
          className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-500"
        >
          Search jobs
        </Link>
        <Link
          to="/register"
          className="rounded-lg border border-slate-300 px-4 py-2 font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-900"
        >
          Start the 2-day trial
        </Link>
      </div>
      <p className="text-sm text-slate-500" data-testid="api-status">
        API:{' '}
        {apiState === 'checking' && 'checking…'}
        {apiState === 'online' && <span className="text-emerald-600">online</span>}
        {apiState === 'offline' && (
          <span className="text-rose-600">offline — start the backend on port 3000</span>
        )}
      </p>
    </section>
  );
}
