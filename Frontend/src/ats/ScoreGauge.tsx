import { bandOf } from './types';

const COLOURS = {
  strong: 'text-emerald-500',
  fair: 'text-amber-500',
  weak: 'text-rose-500',
} as const;

const LABELS = { strong: 'Strong match', fair: 'Fair match', weak: 'Weak match' } as const;

/** A ring that fills to the score (0 to 100), with the number in the middle. */
export function ScoreGauge({ score }: { score: number }) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const filled = (Math.max(0, Math.min(100, score)) / 100) * circumference;
  const band = bandOf(score);

  return (
    <figure className="flex flex-col items-center gap-2">
      <svg viewBox="0 0 120 120" className="h-36 w-36" role="img" aria-label={`ATS score ${score} out of 100`}>
        <circle cx="60" cy="60" r={radius} fill="none" strokeWidth="10" className="stroke-slate-200 dark:stroke-slate-800" />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          stroke="currentColor"
          strokeDasharray={`${filled} ${circumference}`}
          transform="rotate(-90 60 60)"
          className={`${COLOURS[band]} transition-[stroke-dasharray] duration-700`}
        />
        <text x="60" y="66" textAnchor="middle" className="fill-current text-3xl font-bold" fontSize="28">
          {score}
        </text>
      </svg>
      <figcaption className={`text-sm font-medium ${COLOURS[band]}`}>{LABELS[band]}</figcaption>
    </figure>
  );
}
