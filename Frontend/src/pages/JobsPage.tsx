import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert } from '../components/Alert';
import { JobActions } from '../jobs/JobActions';
import { JobCard } from '../jobs/JobCard';
import { useJobSearch } from '../jobs/useJobSearch';

const input =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 dark:border-slate-700 dark:bg-slate-900';
const pageButton =
  'rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium disabled:opacity-40 dark:border-slate-700';

export function JobsPage() {
  // The search lives in the address (?q=&location=&page=), so reload and Back keep it.
  const [params, setParams] = useSearchParams();
  const q = params.get('q')?.trim() ?? '';
  const location = params.get('location')?.trim() ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const [draft, setDraft] = useState({ q, location });
  const [draftError, setDraftError] = useState('');
  const state = useJobSearch(q, location, page);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!draft.q.trim()) {
      setDraftError('Type what you are looking for, for example "react developer"');
      return;
    }
    setDraftError('');
    setParams({ q: draft.q.trim(), ...(draft.location.trim() && { location: draft.location.trim() }) });
  }

  function goToPage(next: number) {
    const copy = new URLSearchParams(params);
    copy.set('page', String(next));
    setParams(copy);
    window.scrollTo({ top: 0 });
  }

  return (
    <section className="space-y-6">
      <h1 className="text-3xl font-bold">Find jobs</h1>

      <form onSubmit={onSubmit} noValidate className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <div>
          <label htmlFor="q" className="sr-only">
            What
          </label>
          <input
            id="q"
            className={input}
            placeholder="Job title or skill, e.g. react developer"
            value={draft.q}
            onChange={(e) => setDraft({ ...draft, q: e.target.value })}
          />
        </div>
        <div>
          <label htmlFor="location" className="sr-only">
            Where
          </label>
          <input
            id="location"
            className={input}
            placeholder="City (optional), e.g. chennai"
            value={draft.location}
            onChange={(e) => setDraft({ ...draft, location: e.target.value })}
          />
        </div>
        <button type="submit" className="rounded-lg bg-indigo-600 px-5 py-2 font-medium text-white hover:bg-indigo-500">
          Search
        </button>
        {draftError && <p className="text-sm text-rose-600 sm:col-span-3">{draftError}</p>}
      </form>

      {state.kind === 'idle' && <p className="text-slate-500">Search for a role to see jobs from across India.</p>}

      {state.kind === 'loading' && (
        <ul aria-label="Loading jobs" className="space-y-3">
          {[1, 2, 3].map((n) => (
            <li key={n} className="h-24 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-900" />
          ))}
        </ul>
      )}

      {state.kind === 'error' && <Alert>{state.message}</Alert>}

      {state.kind === 'done' && state.data.jobs.length === 0 && (
        <p className="text-slate-500">
          No jobs found for “{q}”{location && ` in ${location}`}. Try a broader title.
        </p>
      )}

      {state.kind === 'done' && state.data.jobs.length > 0 && (
        <>
          <p className="text-sm text-slate-500">
            {state.data.total.toLocaleString()} jobs · page {state.data.page}
          </p>
          {state.data.usedFallbackWithoutWhere && (
            <Alert tone="info">No jobs in “{location}”, so these are from all of India.</Alert>
          )}
          <ul className="space-y-3">
            {state.data.jobs.map((job, index) => (
              <li key={job.id || index}>
                <JobCard job={job} actions={<JobActions job={job} />} />
              </li>
            ))}
          </ul>
          <nav aria-label="Pages" className="flex items-center justify-between">
            <button type="button" className={pageButton} disabled={page <= 1} onClick={() => goToPage(page - 1)}>
              Previous
            </button>
            <span className="text-sm text-slate-500">Page {page}</span>
            <button
              type="button"
              className={pageButton}
              disabled={!state.data.hasMore}
              onClick={() => goToPage(page + 1)}
            >
              Next
            </button>
          </nav>
        </>
      )}
    </section>
  );
}
