import { FileText, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert } from '../components/Alert';
import { api } from '../lib/api';
import { messageOf, statusOf } from '../lib/errors';
import type { Resume, ResumeSummary } from '../resumes/types';

export function ResumesPage() {
  const navigate = useNavigate();
  const [resumes, setResumes] = useState<ResumeSummary[] | null>(null);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<{ text: string; upgrade?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get<ResumeSummary[]>('/resumes')
      .then((res) => setResumes(res.data))
      .catch((e: unknown) => setError({ text: messageOf(e) }));
  }, []);

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { data } = await api.post<Resume>('/resumes', { title: title.trim() || 'My resume' });
      navigate(`/resumes/${data.id}`);
    } catch (e) {
      // 403 = the plan's resume limit is reached.
      setError({ text: messageOf(e), upgrade: statusOf(e) === 403 });
      setBusy(false);
    }
  }

  async function onDelete(resume: ResumeSummary) {
    if (!window.confirm(`Delete "${resume.title}"? This can't be undone.`)) return;
    try {
      await api.delete(`/resumes/${resume.id}`);
      setResumes((list) => list?.filter((r) => r.id !== resume.id) ?? null);
    } catch (e) {
      setError({ text: messageOf(e) });
    }
  }

  return (
    <section className="space-y-6">
      <h1 className="text-3xl font-bold">Resumes</h1>

      <form onSubmit={onCreate} className="flex gap-2">
        <label htmlFor="new-title" className="sr-only">
          New resume name
        </label>
        <input
          id="new-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="New resume name, e.g. Frontend developer"
          className="w-full max-w-sm rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
        />
        <button type="submit" disabled={busy} className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-500 disabled:opacity-60">
          Create
        </button>
      </form>

      {error && (
        <Alert>
          {error.text}{' '}
          {error.upgrade && (
            <Link to="/pricing" className="font-medium underline">
              See plans
            </Link>
          )}
        </Alert>
      )}

      {resumes === null && !error && <p className="text-slate-500">Loading…</p>}
      {resumes?.length === 0 && <p className="text-slate-500">No resumes yet. Create your first one above.</p>}

      <ul className="space-y-3">
        {resumes?.map((r) => (
          <li key={r.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <Link to={`/resumes/${r.id}`} className="flex items-center gap-2 font-medium hover:underline">
              <FileText size={18} aria-hidden /> {r.title}
            </Link>
            <span className="flex items-center gap-4 text-sm text-slate-500">
              Edited {new Date(r.updatedAt).toLocaleString()}
              <button type="button" aria-label={`Delete ${r.title}`} onClick={() => onDelete(r)} className="text-rose-600">
                <Trash2 size={16} aria-hidden />
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
