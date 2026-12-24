import type { ReactNode } from 'react';

const TONES = {
  matched: 'bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:ring-emerald-900',
  related: 'bg-sky-50 text-sky-800 ring-sky-200 dark:bg-sky-950/50 dark:text-sky-200 dark:ring-sky-900',
  missing: 'bg-amber-50 text-amber-900 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-200 dark:ring-amber-900',
} as const;

/** A titled list of keyword chips; nothing when the list is empty. */
export function KeywordChips({
  title,
  tone,
  items,
}: {
  title: string;
  tone: keyof typeof TONES;
  items: { key: string; label: ReactNode }[];
}) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold">
        {title} <span className="font-normal text-slate-500">({items.length})</span>
      </h3>
      <ul aria-label={title} className="flex flex-wrap gap-2">
        {items.map((item) => (
          <li key={item.key} className={`rounded-full px-3 py-1 text-sm ring-1 ${TONES[tone]}`}>
            {item.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
