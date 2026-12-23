import { Plus, Trash2, X } from 'lucide-react';
import { useState, type ChangeEvent, type Dispatch, type ReactNode } from 'react';
import type { EditorAction, EditorState } from './reducer';
import type { ListSection } from './types';

const input =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 dark:border-slate-700 dark:bg-slate-900';

type Field = { key: string; label: string; multiline?: boolean };

const LIST_FIELDS: Record<ListSection, { title: string; item: string; fields: Field[] }> = {
  experience: {
    title: 'Experience',
    item: 'experience',
    fields: [
      { key: 'role', label: 'Role' },
      { key: 'company', label: 'Company' },
      { key: 'start', label: 'Start' },
      { key: 'end', label: 'End' },
      { key: 'details', label: 'What you did', multiline: true },
    ],
  },
  education: {
    title: 'Education',
    item: 'education',
    fields: [
      { key: 'degree', label: 'Degree' },
      { key: 'school', label: 'School' },
      { key: 'start', label: 'Start' },
      { key: 'end', label: 'End' },
      { key: 'details', label: 'Details', multiline: true },
    ],
  },
  projects: {
    title: 'Projects',
    item: 'project',
    fields: [
      { key: 'name', label: 'Name' },
      { key: 'link', label: 'Link' },
      { key: 'details', label: 'Details', multiline: true },
    ],
  },
};

function Labeled({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-xs font-medium text-slate-500">
        {label}
      </label>
      {children}
    </div>
  );
}

function ListEditor({ section, state, dispatch }: { section: ListSection; state: EditorState; dispatch: Dispatch<EditorAction> }) {
  const { title, item, fields } = LIST_FIELDS[section];
  const items = state.sections[section] as Record<string, string | undefined>[];

  return (
    <fieldset className="space-y-3">
      <legend className="text-lg font-semibold">{title}</legend>
      {items.map((entry, index) => (
        <div
          key={index}
          role="group"
          aria-label={`${title} ${index + 1}`}
          className="space-y-2 rounded-lg border border-slate-200 p-3 dark:border-slate-800"
        >
          <div className="grid gap-2 sm:grid-cols-2">
            {fields.map((f) => {
              const id = `${section}-${index}-${f.key}`;
              const common = {
                id,
                value: entry[f.key] ?? '',
                onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
                  dispatch({ type: 'updateItem', section, index, field: f.key, value: e.target.value }),
              };
              return (
                <div key={f.key} className={f.multiline ? 'sm:col-span-2' : ''}>
                  <Labeled id={id} label={f.label}>
                    {f.multiline ? <textarea rows={3} className={input} {...common} /> : <input className={input} {...common} />}
                  </Labeled>
                </div>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => dispatch({ type: 'removeItem', section, index })}
            className="inline-flex items-center gap-1 text-sm text-rose-600 hover:underline"
          >
            <Trash2 size={14} aria-hidden /> Remove {item} {index + 1}
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => dispatch({ type: 'addItem', section })}
        className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-900"
      >
        <Plus size={14} aria-hidden /> Add {item}
      </button>
    </fieldset>
  );
}

function SkillsEditor({ state, dispatch }: { state: EditorState; dispatch: Dispatch<EditorAction> }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    dispatch({ type: 'addSkill', skill: draft });
    setDraft('');
  };
  return (
    <fieldset className="space-y-2">
      <legend className="text-lg font-semibold">Skills</legend>
      <ul className="flex flex-wrap gap-2">
        {state.sections.skills.map((skill, i) => (
          <li key={skill} className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 text-sm text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
            {skill}
            <button type="button" aria-label={`Remove skill ${skill}`} onClick={() => dispatch({ type: 'removeSkill', index: i })}>
              <X size={14} aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <label htmlFor="new-skill" className="sr-only">
          New skill
        </label>
        <input
          id="new-skill"
          className={input}
          placeholder="Add a skill and press Enter"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" onClick={add} className="rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-700">
          Add
        </button>
      </div>
    </fieldset>
  );
}

const PERSONAL: { key: keyof EditorState['sections']['personal']; label: string }[] = [
  { key: 'fullName', label: 'Full name' },
  { key: 'headline', label: 'Headline' },
  { key: 'email', label: 'Email' },
  { key: 'phone', label: 'Phone' },
  { key: 'location', label: 'Location' },
  { key: 'website', label: 'Website or LinkedIn' },
];

/** The whole editing form; every change goes through `dispatch`. */
export function ResumeForm({ state, dispatch }: { state: EditorState; dispatch: Dispatch<EditorAction> }) {
  return (
    <div className="space-y-8">
      <Labeled id="resume-title" label="Resume name (only you see this)">
        <input id="resume-title" className={input} value={state.title} onChange={(e) => dispatch({ type: 'setTitle', title: e.target.value })} />
      </Labeled>

      <fieldset className="space-y-2">
        <legend className="text-lg font-semibold">Personal details</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {PERSONAL.map((f) => (
            <Labeled key={f.key} id={`personal-${f.key}`} label={f.label}>
              <input
                id={`personal-${f.key}`}
                className={input}
                value={state.sections.personal[f.key]}
                onChange={(e) => dispatch({ type: 'setPersonal', field: f.key, value: e.target.value })}
              />
            </Labeled>
          ))}
        </div>
      </fieldset>

      <Labeled id="summary" label="Summary">
        <textarea id="summary" rows={4} className={input} value={state.sections.summary} onChange={(e) => dispatch({ type: 'setSummary', value: e.target.value })} />
      </Labeled>

      <ListEditor section="experience" state={state} dispatch={dispatch} />
      <ListEditor section="education" state={state} dispatch={dispatch} />
      <ListEditor section="projects" state={state} dispatch={dispatch} />
      <SkillsEditor state={state} dispatch={dispatch} />
    </div>
  );
}
