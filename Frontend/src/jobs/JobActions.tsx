import { Bookmark, BookmarkCheck, CheckCircle2, Send } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import type { ActionResult } from './MyJobsContext';
import type { Job } from './types';
import { useMyJobs } from './useMyJobs';

const button =
  'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium disabled:cursor-default';

/** Save / Saved and Apply / Applied buttons for one job. */
export function JobActions({ job }: { job: Job }) {
  const { status } = useAuth();
  const { isSaved, isApplied, save, unsave, apply } = useMyJobs();
  const [result, setResult] = useState<ActionResult | null>(null);

  if (status !== 'authenticated') {
    return (
      <Link to="/login" className="text-sm text-indigo-600 hover:underline dark:text-indigo-400">
        Log in to save
      </Link>
    );
  }

  const saved = isSaved(job.id);
  const applied = isApplied(job.id);

  async function onApply() {
    // Open the employer's page straight away (browsers block pop-ups opened after an await).
    if (job.redirectUrl) window.open(job.redirectUrl, '_blank', 'noopener,noreferrer');
    setResult(await apply(job));
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        <button
          type="button"
          aria-pressed={saved}
          onClick={async () => setResult(saved ? await unsave(job.id) : await save(job))}
          className={`${button} ${
            saved
              ? 'border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-300'
              : 'border-slate-300 dark:border-slate-700'
          }`}
        >
          {saved ? <BookmarkCheck size={16} aria-hidden /> : <Bookmark size={16} aria-hidden />}
          {saved ? 'Saved' : 'Save'}
        </button>
        <button
          type="button"
          disabled={applied}
          onClick={onApply}
          className={`${button} ${
            applied
              ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
              : 'border-indigo-600 bg-indigo-600 text-white hover:bg-indigo-500'
          }`}
        >
          {applied ? <CheckCircle2 size={16} aria-hidden /> : <Send size={16} aria-hidden />}
          {applied ? 'Applied' : 'Apply'}
        </button>
      </div>
      {result && !result.ok && (
        <p role="alert" className="text-xs text-rose-600">
          {result.error}
        </p>
      )}
      {result?.ok && result.note && (
        <p role="status" className="text-xs text-slate-500">
          {result.note}
        </p>
      )}
    </div>
  );
}
