import type { ResumeSections } from './types';

const when = (start?: string, end?: string) => [start, end].filter(Boolean).join(' – ');

/** A print-style view of the resume, updated as you type. */
export function ResumePreview({ sections }: { sections: ResumeSections }) {
  const { personal: p } = sections;
  const contact = [p.email, p.phone, p.location, p.website].filter(Boolean).join(' · ');

  return (
    <article aria-label="Resume preview" className="space-y-4 rounded-xl bg-white p-6 text-sm text-slate-900 shadow ring-1 ring-slate-200">
      <header className="border-b border-slate-200 pb-3">
        <h2 className="text-2xl font-bold">{p.fullName || 'Your name'}</h2>
        {p.headline && <p className="text-slate-600">{p.headline}</p>}
        {contact && <p className="mt-1 text-xs text-slate-500">{contact}</p>}
      </header>

      {sections.summary && <p className="whitespace-pre-line">{sections.summary}</p>}

      {sections.experience.length > 0 && (
        <section>
          <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-indigo-700">Experience</h3>
          <ul className="space-y-2">
            {sections.experience.map((e, i) => (
              <li key={i}>
                <div className="flex justify-between gap-2 font-semibold">
                  <span>{[e.role, e.company].filter(Boolean).join(' · ') || 'Role · Company'}</span>
                  <span className="shrink-0 font-normal text-slate-500">{when(e.start, e.end)}</span>
                </div>
                {e.details && <p className="whitespace-pre-line text-slate-700">{e.details}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {sections.education.length > 0 && (
        <section>
          <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-indigo-700">Education</h3>
          <ul className="space-y-2">
            {sections.education.map((e, i) => (
              <li key={i}>
                <div className="flex justify-between gap-2 font-semibold">
                  <span>{[e.degree, e.school].filter(Boolean).join(' · ') || 'Degree · School'}</span>
                  <span className="shrink-0 font-normal text-slate-500">{when(e.start, e.end)}</span>
                </div>
                {e.details && <p className="whitespace-pre-line text-slate-700">{e.details}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {sections.projects.length > 0 && (
        <section>
          <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-indigo-700">Projects</h3>
          <ul className="space-y-2">
            {sections.projects.map((pr, i) => (
              <li key={i}>
                <span className="font-semibold">{pr.name || 'Project'}</span>
                {pr.link && <span className="text-slate-500"> · {pr.link}</span>}
                {pr.details && <p className="whitespace-pre-line text-slate-700">{pr.details}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {sections.skills.length > 0 && (
        <section>
          <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-indigo-700">Skills</h3>
          <p>{sections.skills.join(', ')}</p>
        </section>
      )}
    </article>
  );
}
