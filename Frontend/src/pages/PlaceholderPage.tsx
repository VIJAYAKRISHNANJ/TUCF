type Props = { title: string; phase: number };

/** Stands in for a page that a later roadmap phase builds. */
export function PlaceholderPage({ title, phase }: Props) {
  return (
    <section className="space-y-2">
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="text-slate-500">Coming in Phase {phase}.</p>
    </section>
  );
}
