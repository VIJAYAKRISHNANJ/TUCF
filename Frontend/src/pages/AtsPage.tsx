import { FileUp } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { KeywordChips } from '../ats/KeywordChips';
import { ScoreGauge } from '../ats/ScoreGauge';
import { fileProblem, MAX_JOB_LENGTH, MIN_JOB_LENGTH, type AtsResult } from '../ats/types';
import { Alert } from '../components/Alert';
import { api } from '../lib/api';
import { messageOf, statusOf } from '../lib/errors';
import { UpgradeRequired } from '../plans/UpgradeRequired';

export function AtsPage() {
  const [file, setFile] = useState<File | null>(null);
  const [job, setJob] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [locked, setLocked] = useState(false);
  const [result, setResult] = useState<AtsResult | null>(null);
  const [history, setHistory] = useState<AtsResult[]>([]);

  useEffect(() => {
    api
      .get<AtsResult[]>('/ats/results')
      .then((res) => setHistory(res.data))
      .catch(() => setHistory([])); // the history is extra: the analyzer still works without it
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const problem =
      fileProblem(file) ??
      (job.trim().length < MIN_JOB_LENGTH ? `Paste the job description (at least ${MIN_JOB_LENGTH} characters).` : null);
    if (problem) {
      setError(problem);
      return;
    }

    const form = new FormData();
    form.append('resume', file as File);
    form.append('jobDescription', job.trim());

    setBusy(true);
    setError('');
    try {
      // The browser sets the multipart Content-Type (with its boundary) itself.
      const res = await api.post<AtsResult>('/ats/analyze', form, { timeout: 60_000 });
      setResult(res.data);
      setHistory((h) => [res.data, ...h.filter((r) => r.id !== res.data.id)].slice(0, 10));
    } catch (err) {
      if (statusOf(err) === 403) setLocked(true);
      else setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  if (locked) return <UpgradeRequired feature="The ATS analyzer" />;

  return (
    <section className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold">ATS analyzer</h1>
        <p className="text-slate-500">
          See how well your resume covers the words a job ad asks for, the way applicant tracking systems check it.
        </p>
      </div>

      <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2" noValidate>
        <div className="space-y-1">
          <label htmlFor="resume" className="block text-sm font-medium">
            Resume (PDF, up to 2 MB)
          </label>
          <label
            htmlFor="resume"
            className="flex h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 p-4 text-center text-sm text-slate-500 hover:border-indigo-400 dark:border-slate-700"
          >
            <FileUp aria-hidden />
            {file ? <span className="font-medium text-slate-800 dark:text-slate-200">{file.name}</span> : 'Choose a PDF'}
          </label>
          <input
            id="resume"
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="job" className="block text-sm font-medium">
            Job description
          </label>
          <textarea
            id="job"
            value={job}
            maxLength={MAX_JOB_LENGTH}
            onChange={(e) => setJob(e.target.value)}
            placeholder="Paste the whole job ad here"
            className="h-40 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900"
          />
        </div>

        <div className="space-y-3 md:col-span-2">
          {error && <Alert>{error}</Alert>}
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
          >
            {busy ? 'Analyzing…' : 'Analyze'}
          </button>
        </div>
      </form>

      {result && (
        <div aria-label="Result" role="region" className="grid gap-6 rounded-xl border border-slate-200 p-6 md:grid-cols-[auto_1fr] dark:border-slate-800">
          <ScoreGauge score={result.score} />
          <div className="space-y-4">
            <KeywordChips
              title="Found in your resume"
              tone="matched"
              items={result.matched.map((k) => ({ key: k, label: k }))}
            />
            <KeywordChips
              title="Similar words (half credit)"
              tone="related"
              items={result.related.map((r) => ({ key: r.keyword, label: `${r.keyword} ≈ ${r.foundAs}` }))}
            />
            <KeywordChips
              title="Missing"
              tone="missing"
              items={result.missing.map((k) => ({ key: k, label: k }))}
            />
            {!result.semantic && (
              <p className="text-sm text-slate-500">
                Pro also gives half credit for similar words, such as “manager” for “management”.{' '}
                <Link to="/pricing" className="text-indigo-600 hover:underline dark:text-indigo-400">
                  See plans
                </Link>
              </p>
            )}
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold">Recent analyses</h2>
          <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {history.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => setResult(r)}
                  className="flex w-full items-center justify-between gap-3 p-3 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-900"
                >
                  <span className="min-w-0 truncate">{r.jobTitle}</span>
                  <span className="flex shrink-0 items-center gap-3 text-slate-500">
                    {new Date(r.createdAt).toLocaleDateString()}
                    <span className="w-10 text-right font-semibold text-slate-900 dark:text-slate-100">{r.score}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
