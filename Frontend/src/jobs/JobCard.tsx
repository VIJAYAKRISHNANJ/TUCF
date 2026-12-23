import { Building2, ExternalLink, MapPin } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Job } from './types';

/** One job in a list. `actions` holds buttons such as Save and Apply. */
export function JobCard({ job, actions }: { job: Job; actions?: ReactNode }) {
  return (
    <article className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-start sm:justify-between dark:border-slate-800">
      <div className="min-w-0 space-y-1">
        <h3 className="font-semibold">{job.title}</h3>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Building2 size={14} aria-hidden /> {job.company}
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin size={14} aria-hidden /> {job.location}
          </span>
        </p>
        {job.redirectUrl && (
          <a
            href={job.redirectUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm text-indigo-600 hover:underline dark:text-indigo-400"
          >
            View on employer site <ExternalLink size={14} aria-hidden />
          </a>
        )}
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </article>
  );
}
