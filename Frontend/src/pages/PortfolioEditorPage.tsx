import { Eye, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { Alert } from '../components/Alert';
import { FormField } from '../components/FormField';
import { api } from '../lib/api';
import { messageOf, statusOf } from '../lib/errors';
import { UpgradeRequired } from '../plans/UpgradeRequired';
import {
  SLUG_PATTERN,
  slugify,
  type Portfolio,
  type PortfolioLink,
  type PortfolioProject,
  type PublicPortfolio,
} from '../portfolio/types';

type Draft = Omit<PublicPortfolio, 'projects' | 'links'> & {
  projects: Required<PortfolioProject>[];
  links: PortfolioLink[];
};

const input =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900';

function toDraft(p: PublicPortfolio): Draft {
  return {
    ...p,
    projects: p.projects.map((x) => ({ name: x.name, description: x.description ?? '', url: x.url ?? '' })),
    links: p.links,
  };
}

/** Drops empty rows and empty optional fields before saving. */
function toBody(d: Draft) {
  return {
    ...d,
    projects: d.projects
      .filter((p) => p.name.trim())
      .map((p) => ({ name: p.name, ...(p.description.trim() && { description: p.description }), ...(p.url.trim() && { url: p.url }) })),
    links: d.links.filter((l) => l.label.trim() || l.url.trim()),
  };
}

export function PortfolioEditorPage() {
  const { user } = useAuth();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saved, setSaved] = useState<Portfolio | null>(null);
  const [error, setError] = useState('');
  const [slugError, setSlugError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);

  // Load once the account is known: the name is used for the suggestion.
  const userName = user?.name;
  useEffect(() => {
    if (userName === undefined) return;
    api
      .get<Portfolio>('/portfolio')
      .then((res) => {
        setSaved(res.data);
        setDraft(toDraft(res.data));
      })
      .catch((e: unknown) => {
        if (statusOf(e) !== 404) setError(messageOf(e));
        const name = userName;
        setDraft({ slug: slugify(name), displayName: name, headline: '', bio: '', projects: [], links: [] });
      });
  }, [userName]);

  if (locked) return <UpgradeRequired feature="The portfolio page" />;
  if (!draft) return <p className="text-slate-500">{error || 'Loading…'}</p>;

  const set = (patch: Partial<Draft>) => {
    setDraft({ ...draft, ...patch });
    setNotice('');
  };
  const setProject = (i: number, patch: Partial<Draft['projects'][number]>) =>
    set({ projects: draft.projects.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  const setLink = (i: number, patch: Partial<PortfolioLink>) =>
    set({ links: draft.links.map((l, j) => (j === i ? { ...l, ...patch } : l)) });

  async function onSave(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;
    const slug = draft.slug.trim().toLowerCase();
    if (slug.length < 3 || !SLUG_PATTERN.test(slug)) {
      setSlugError('Use 3 to 40 letters, digits and single hyphens.');
      return;
    }
    setBusy(true);
    setError('');
    setSlugError('');
    try {
      const res = await api.put<Portfolio>('/portfolio', toBody({ ...draft, slug }));
      setSaved(res.data);
      setDraft(toDraft(res.data));
      setNotice('Saved. Your page is live.');
    } catch (err) {
      const status = statusOf(err);
      if (status === 403) setLocked(true);
      else if (status === 409) setSlugError('That address is already taken. Try another.');
      else setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  const publicPath = `/p/${saved?.slug ?? ''}`;

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold">Portfolio</h1>
          <p className="text-slate-500">A public page you can share with recruiters. Anyone with the link can see it.</p>
        </div>
        {saved && (
          <div className="flex items-center gap-4 text-sm">
            <span className="flex items-center gap-1 text-slate-500">
              <Eye size={16} aria-hidden /> {saved.views} {saved.views === 1 ? 'view' : 'views'}
            </span>
            <Link to={publicPath} className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
              View public page
            </Link>
          </div>
        )}
      </div>

      <form onSubmit={onSave} className="space-y-6" noValidate>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1">
            <FormField
              label="Web address"
              name="slug"
              value={draft.slug}
              onChange={(e) => set({ slug: e.target.value })}
              error={slugError}
              maxLength={40}
            />
            <p className="text-xs text-slate-500">
              {window.location.origin}/p/{draft.slug || 'your-name'}
            </p>
          </div>
          <FormField label="Name" name="displayName" value={draft.displayName} onChange={(e) => set({ displayName: e.target.value })} maxLength={80} />
          <div className="md:col-span-2">
            <FormField label="Headline" name="headline" value={draft.headline} onChange={(e) => set({ headline: e.target.value })} maxLength={120} placeholder="Frontend developer who loves accessible UI" />
          </div>
          <div className="space-y-1 md:col-span-2">
            <label htmlFor="bio" className="block text-sm font-medium">
              About you
            </label>
            <textarea id="bio" value={draft.bio} onChange={(e) => set({ bio: e.target.value })} maxLength={2000} className={`${input} h-32`} />
          </div>
        </div>

        <fieldset className="space-y-3">
          <legend className="text-lg font-semibold">Projects</legend>
          {draft.projects.map((p, i) => (
            <div key={i} className="grid gap-2 rounded-xl border border-slate-200 p-3 md:grid-cols-[1fr_1fr_auto] dark:border-slate-800">
              <input aria-label={`Project ${i + 1} name`} placeholder="Name" value={p.name} onChange={(e) => setProject(i, { name: e.target.value })} className={input} />
              <input aria-label={`Project ${i + 1} link`} placeholder="https://…" value={p.url} onChange={(e) => setProject(i, { url: e.target.value })} className={input} />
              <button type="button" aria-label={`Remove project ${i + 1}`} onClick={() => set({ projects: draft.projects.filter((_, j) => j !== i) })} className="px-2 text-rose-600">
                <Trash2 size={18} aria-hidden />
              </button>
              <input aria-label={`Project ${i + 1} description`} placeholder="What it does, what you used" value={p.description} onChange={(e) => setProject(i, { description: e.target.value })} className={`${input} md:col-span-3`} />
            </div>
          ))}
          {draft.projects.length < 12 && (
            <button type="button" onClick={() => set({ projects: [...draft.projects, { name: '', description: '', url: '' }] })} className="flex items-center gap-1 text-sm font-medium text-indigo-600 dark:text-indigo-400">
              <Plus size={16} aria-hidden /> Add project
            </button>
          )}
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="text-lg font-semibold">Links</legend>
          {draft.links.map((l, i) => (
            <div key={i} className="grid gap-2 md:grid-cols-[12rem_1fr_auto]">
              <input aria-label={`Link ${i + 1} label`} placeholder="GitHub" value={l.label} onChange={(e) => setLink(i, { label: e.target.value })} className={input} />
              <input aria-label={`Link ${i + 1} address`} placeholder="https://…" value={l.url} onChange={(e) => setLink(i, { url: e.target.value })} className={input} />
              <button type="button" aria-label={`Remove link ${i + 1}`} onClick={() => set({ links: draft.links.filter((_, j) => j !== i) })} className="px-2 text-rose-600">
                <Trash2 size={18} aria-hidden />
              </button>
            </div>
          ))}
          {draft.links.length < 8 && (
            <button type="button" onClick={() => set({ links: [...draft.links, { label: '', url: '' }] })} className="flex items-center gap-1 text-sm font-medium text-indigo-600 dark:text-indigo-400">
              <Plus size={16} aria-hidden /> Add link
            </button>
          )}
        </fieldset>

        {error && <Alert>{error}</Alert>}
        {notice && <Alert tone="success">{notice}</Alert>}
        <button type="submit" disabled={busy} className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-500 disabled:opacity-60">
          {busy ? 'Saving…' : saved ? 'Save changes' : 'Publish portfolio'}
        </button>
      </form>
    </section>
  );
}
