import { Link } from 'react-router-dom';
import { JobActions } from '../jobs/JobActions';
import { JobCard } from '../jobs/JobCard';
import type { TrackedJob } from '../jobs/MyJobsContext';
import type { Job } from '../jobs/types';
import { useMyJobs } from '../jobs/useMyJobs';

function toJob(row: TrackedJob): Job {
  return {
    id: row.jobId,
    title: row.title,
    company: row.company,
    location: row.location ?? '—',
    redirectUrl: row.redirectUrl ?? '',
  };
}

/** The Saved or Applied list, newest first (the API sorts it). */
export function MyJobsPage({ kind }: { kind: 'saved' | 'applied' }) {
  const { saved, applied, loading } = useMyJobs();
  const rows = kind === 'saved' ? saved : applied;
  const title = kind === 'saved' ? 'Saved jobs' : 'Applied jobs';

  return (
    <section className="space-y-6">
      <h1 className="text-3xl font-bold">{title}</h1>
      {loading && <p className="text-slate-500">Loading…</p>}
      {!loading && rows.length === 0 && (
        <p className="text-slate-500">
          {kind === 'saved' ? 'You have not saved any jobs yet.' : 'You have not applied to any jobs yet.'}{' '}
          <Link to="/jobs" className="text-indigo-600 hover:underline dark:text-indigo-400">
            Find jobs
          </Link>
        </p>
      )}
      <ul className="space-y-3">
        {rows.map((row) => (
          <li key={row.jobId}>
            <JobCard job={toJob(row)} actions={<JobActions job={toJob(row)} />} />
            {row.appliedAt && kind === 'applied' && (
              <p className="mt-1 text-xs text-slate-500">
                Applied on {new Date(row.appliedAt).toLocaleDateString()}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
