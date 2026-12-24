import { CheckCircle2, Circle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Alert } from '../components/Alert';
import { api } from '../lib/api';
import { messageOf, statusOf } from '../lib/errors';
import { ProgressBar } from '../roadmaps/ProgressBar';
import { percent, type Roadmap } from '../roadmaps/types';

export function RoadmapPage() {
  const { slug = '' } = useParams();
  const [roadmap, setRoadmap] = useState<Roadmap | null>(null);
  const [error, setError] = useState('');
  const [limit, setLimit] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get<Roadmap>(`/roadmaps/${slug}`)
      .then((res) => setRoadmap(res.data))
      .catch((e: unknown) => setError(statusOf(e) === 404 ? 'There is no such roadmap.' : messageOf(e)));
  }, [slug]);

  if (error && !roadmap) return <Alert>{error}</Alert>;
  if (!roadmap) return <p className="text-slate-500">Loading…</p>;

  async function start() {
    setBusy(true);
    setError('');
    try {
      setRoadmap((await api.post<Roadmap>(`/roadmaps/${slug}/start`)).data);
    } catch (e) {
      if (statusOf(e) === 403) setLimit(messageOf(e));
      else setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  async function stop() {
    if (!window.confirm('Stop this roadmap? Your ticks on it are cleared.')) return;
    setBusy(true);
    try {
      await api.delete(`/roadmaps/${slug}/start`);
      setRoadmap((r) => r && { ...r, started: false, startedAt: null, doneSteps: 0, progress: 0, steps: r.steps.map((s) => ({ ...s, done: false })) });
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  /** Optimistic: the tick shows at once and is undone if the server says no. */
  async function toggle(stepId: string, done: boolean) {
    const before = roadmap;
    if (!before) return;
    const steps = before.steps.map((s) => (s.id === stepId ? { ...s, done } : s));
    const doneSteps = steps.filter((s) => s.done).length;
    setRoadmap({ ...before, steps, doneSteps, progress: percent(doneSteps, steps.length) });
    setError('');
    try {
      setRoadmap((await api.put<Roadmap>(`/roadmaps/${slug}/steps/${stepId}`, { done })).data);
    } catch (e) {
      setRoadmap(before);
      setError(messageOf(e));
    }
  }

  return (
    <section className="space-y-6">
      <Link to="/roadmaps" className="text-sm text-indigo-600 hover:underline dark:text-indigo-400">
        ← All roadmaps
      </Link>
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">{roadmap.title}</h1>
        <p className="text-slate-500">{roadmap.description}</p>
      </div>

      <div className="space-y-2">
        <ProgressBar value={roadmap.progress} label={`${roadmap.title} progress`} />
        <p className="text-sm text-slate-500">
          {roadmap.doneSteps} of {roadmap.totalSteps} steps · {roadmap.progress}%
        </p>
      </div>

      {limit && (
        <Alert tone="info">
          {limit}{' '}
          <Link to="/pricing" className="font-medium underline">
            See plans
          </Link>
        </Alert>
      )}
      {error && <Alert>{error}</Alert>}

      {roadmap.started ? (
        <button type="button" onClick={stop} disabled={busy} className="text-sm text-rose-600 hover:underline disabled:opacity-60">
          Stop this roadmap
        </button>
      ) : (
        <button type="button" onClick={start} disabled={busy} className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-500 disabled:opacity-60">
          Start this roadmap
        </button>
      )}

      <ol className="space-y-2">
        {roadmap.steps.map((step) => (
          <li key={step.id}>
            <label
              className={`flex gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800 ${roadmap.started ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900' : 'opacity-70'}`}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={step.done}
                disabled={!roadmap.started}
                onChange={(e) => toggle(step.id, e.target.checked)}
                aria-label={`${step.position + 1}. ${step.title}`}
              />
              {step.done ? (
                <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-500" aria-hidden />
              ) : (
                <Circle className="mt-0.5 shrink-0 text-slate-400" aria-hidden />
              )}
              <span className="space-y-1">
                <span className={`block font-medium ${step.done ? 'text-slate-500 line-through' : ''}`}>
                  {step.position + 1}. {step.title}
                </span>
                <span className="block text-sm text-slate-500">{step.description}</span>
              </span>
            </label>
          </li>
        ))}
      </ol>
    </section>
  );
}
