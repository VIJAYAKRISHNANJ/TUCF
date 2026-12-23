import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from '../auth/useAuth';
import { api } from '../lib/api';
import { messageOf, statusOf } from '../lib/errors';
import type { Job } from './types';

/** A saved or applied row as the API returns it. */
export type TrackedJob = {
  id: string;
  jobId: string;
  title: string;
  company: string;
  location: string | null;
  redirectUrl: string | null;
  savedAt?: string;
  appliedAt?: string;
};

/** What the UI shows after a click: nothing, a friendly note, or an error. */
export type ActionResult = { ok: true; note?: string } | { ok: false; error: string };

export type MyJobsValue = {
  saved: TrackedJob[];
  applied: TrackedJob[];
  loading: boolean;
  isSaved: (jobId: string) => boolean;
  isApplied: (jobId: string) => boolean;
  save: (job: Job) => Promise<ActionResult>;
  unsave: (jobId: string) => Promise<ActionResult>;
  apply: (job: Job) => Promise<ActionResult>;
};

export const MyJobsContext = createContext<MyJobsValue | null>(null);

function toBody(job: Job) {
  return {
    jobId: job.id,
    title: job.title,
    company: job.company,
    location: job.location || undefined,
    redirectUrl: job.redirectUrl || undefined,
  };
}

function toTracked(job: Job, stamp: 'savedAt' | 'appliedAt'): TrackedJob {
  return { ...toBody(job), id: `pending-${job.id}`, location: job.location, redirectUrl: job.redirectUrl, [stamp]: new Date().toISOString() };
}

/**
 * The user's saved and applied jobs, shared by every page.
 * Changes show at once (optimistic) and are undone if the API refuses them.
 */
export function MyJobsProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const [saved, setSaved] = useState<TrackedJob[]>([]);
  const [applied, setApplied] = useState<TrackedJob[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (status !== 'authenticated') {
      setSaved([]);
      setApplied([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    Promise.all([api.get<TrackedJob[]>('/jobs/saved'), api.get<TrackedJob[]>('/jobs/applied')])
      .then(([s, a]) => {
        if (cancelled) return;
        setSaved(s.data);
        setApplied(a.data);
      })
      .catch(() => {})
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [status]);

  const isSaved = useCallback((jobId: string) => saved.some((j) => j.jobId === jobId), [saved]);
  const isApplied = useCallback((jobId: string) => applied.some((j) => j.jobId === jobId), [applied]);

  const save = useCallback(async (job: Job): Promise<ActionResult> => {
    const optimistic = toTracked(job, 'savedAt');
    setSaved((list) => [optimistic, ...list]);
    try {
      const { data } = await api.post<TrackedJob>('/jobs/save', toBody(job));
      setSaved((list) => list.map((j) => (j === optimistic ? data : j)));
      return { ok: true };
    } catch (error) {
      if (statusOf(error) === 409) {
        // Saved earlier (maybe in another tab): it IS saved, so keep it.
        return { ok: true, note: 'Already in your saved jobs.' };
      }
      setSaved((list) => list.filter((j) => j !== optimistic));
      return { ok: false, error: messageOf(error, 'Could not save this job.') };
    }
  }, []);

  const unsave = useCallback(
    async (jobId: string): Promise<ActionResult> => {
      const before = saved;
      setSaved((list) => list.filter((j) => j.jobId !== jobId));
      try {
        await api.delete(`/jobs/saved/${encodeURIComponent(jobId)}`);
        return { ok: true };
      } catch (error) {
        if (statusOf(error) === 404) return { ok: true }; // already gone
        setSaved(before);
        return { ok: false, error: messageOf(error, 'Could not remove this job.') };
      }
    },
    [saved],
  );

  const apply = useCallback(async (job: Job): Promise<ActionResult> => {
    const optimistic = toTracked(job, 'appliedAt');
    setApplied((list) => [optimistic, ...list]);
    try {
      const { data } = await api.post<{ application: TrackedJob }>('/jobs/apply', toBody(job));
      setApplied((list) => list.map((j) => (j === optimistic ? data.application : j)));
      return { ok: true, note: 'Marked as applied.' };
    } catch (error) {
      if (statusOf(error) === 409) return { ok: true, note: 'You already applied to this job.' };
      setApplied((list) => list.filter((j) => j !== optimistic));
      return { ok: false, error: messageOf(error, 'Could not record the application.') };
    }
  }, []);

  const value = useMemo(
    () => ({ saved, applied, loading, isSaved, isApplied, save, unsave, apply }),
    [saved, applied, loading, isSaved, isApplied, save, unsave, apply],
  );
  return <MyJobsContext.Provider value={value}>{children}</MyJobsContext.Provider>;
}
