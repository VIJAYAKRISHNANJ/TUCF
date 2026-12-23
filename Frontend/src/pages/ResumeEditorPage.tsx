import { ArrowLeft, Download } from 'lucide-react';
import { useCallback, useEffect, useReducer, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Alert } from '../components/Alert';
import { api } from '../lib/api';
import { messageOf, statusOf } from '../lib/errors';
import { UpgradeRequired } from '../plans/UpgradeRequired';
import { downloadResumePdf } from '../resumes/downloadPdf';
import { editorReducer, type EditorState } from '../resumes/reducer';
import { ResumeForm } from '../resumes/ResumeForm';
import { ResumePreview } from '../resumes/ResumePreview';
import type { Resume } from '../resumes/types';
import { useAutosave, type SaveStatus } from '../resumes/useAutosave';

const STATUS_TEXT: Record<SaveStatus, string> = {
  saved: 'All changes saved',
  pending: 'Unsaved changes…',
  saving: 'Saving…',
  error: 'Could not save. Keep this page open; we will try again on your next change.',
};

function Editor({ resume }: { resume: Resume }) {
  const [state, dispatch] = useReducer(editorReducer, {
    title: resume.title,
    sections: resume.sections,
    version: 0,
  });

  const save = useCallback(
    (s: EditorState) => api.patch(`/resumes/${resume.id}`, { title: s.title.trim() || 'Untitled resume', sections: s.sections }),
    [resume.id],
  );
  const status = useAutosave(state, state.version, save);
  const [pdf, setPdf] = useState<'idle' | 'working' | 'upgrade' | { error: string }>('idle');

  async function onDownload() {
    setPdf('working');
    try {
      await save(state); // the PDF must include edits made in the last second
      await downloadResumePdf(resume.id, 'resume.pdf');
      setPdf('idle');
    } catch (e) {
      setPdf(statusOf(e) === 403 ? 'upgrade' : { error: messageOf(e, 'Could not create the PDF.') });
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/resumes" className="inline-flex items-center gap-1 text-sm text-indigo-600 hover:underline dark:text-indigo-400">
          <ArrowLeft size={16} aria-hidden /> All resumes
        </Link>
        <div className="flex items-center gap-4">
          <p role="status" className={`text-sm ${status === 'error' ? 'text-rose-600' : 'text-slate-500'}`}>
            {STATUS_TEXT[status]}
          </p>
          <button
            type="button"
            onClick={onDownload}
            disabled={pdf === 'working'}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60"
          >
            <Download size={16} aria-hidden /> {pdf === 'working' ? 'Preparing PDF…' : 'Download PDF'}
          </button>
        </div>
      </div>
      {pdf === 'upgrade' && <UpgradeRequired feature="Resume PDF export" plan="STARTER" />}
      {typeof pdf === 'object' && <Alert>{pdf.error}</Alert>}
      <div className="grid gap-8 lg:grid-cols-2">
        <ResumeForm state={state} dispatch={dispatch} />
        <div className="lg:sticky lg:top-4 lg:self-start">
          <ResumePreview sections={state.sections} />
        </div>
      </div>
    </section>
  );
}

export function ResumeEditorPage() {
  const { id } = useParams();
  const [resume, setResume] = useState<Resume | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get<Resume>(`/resumes/${id}`)
      .then((res) => setResume(res.data))
      .catch((e: unknown) => setError(messageOf(e)));
  }, [id]);

  if (error) return <Alert>{error}</Alert>;
  if (!resume) return <p className="text-slate-500">Loading…</p>;
  // key: a different resume starts a fresh editor.
  return <Editor key={resume.id} resume={resume} />;
}
