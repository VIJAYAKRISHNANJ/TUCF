/**
 * Keyword scoring for the ATS analyzer (Phase 21).
 *
 * The idea is the one most applicant tracking systems start from: pull the
 * important words out of the job description, then check which of them the
 * resume contains. No network, no model: plain text processing.
 */

/** Common English words plus job-ad filler that says nothing about skills. */
export const STOP_WORDS = new Set(
  `a about above after again against all also am an and any are as at be because
  been before being below between both but by can could did do does doing down
  during each etc few for from further get had has have having he her here hers
  him his how i if in into is it its itself just let me more most my no nor not
  now of off on once only or other our ours out over own per same she should so
  some such than that the their theirs them then there these they this those
  through to too under until up us very via was we were what when where which
  while who whom why will with would you your yours
  ability able across apply candidate candidates company day days deliver desired
  environment excellent experience experienced familiarity fast good great help
  ideal including join know knowledge knows least looking make must need needed new nice
  opportunity plus preferred proficiency proficient required requirement
  requirements responsibilities responsible role skill skills solid strong team
  teams understanding use using want well within work working year years`
    .split(/\s+/)
    .filter(Boolean),
);

/** At most this many keywords are taken from a job description. */
export const MAX_KEYWORDS = 30;

/**
 * Lower-cases the text and splits it into words. Keeps the characters that
 * matter in tech names (c++, c#, node.js), drops a full stop at the end of a
 * word, and skips numbers and one-letter words.
 */
export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#.]+/g, ' ')
    .split(' ')
    .map((word) => word.replace(/^\.+|\.+$/g, ''))
    .filter((word) => word.length >= 2 && /[a-z]/.test(word));
}

/** Names that end in "s" but are not plurals. */
const NO_STEM = new Set([
  'redis',
  'kubernetes',
  'jenkins',
  'pandas',
  'express',
  'postgres',
  'windows',
  'sales',
  'analytics',
  'ios',
]);

/**
 * A very small stemmer: "apis" -> "api", "databases" -> "database", so a
 * plural in the job and a singular in the resume still match. Words ending in
 * ss, us or sis (class, status, analysis) and the names above are left alone.
 */
export function normalizeToken(word: string): string {
  if (
    word.length > 3 &&
    word.endsWith('s') &&
    !/(ss|us|sis)$/.test(word) &&
    !NO_STEM.has(word)
  ) {
    return word.slice(0, -1);
  }
  return word;
}

export type Keyword = {
  /** The normalized form used for matching. */
  key: string;
  /** The word as first written in the job description, for display. */
  label: string;
  /** How often the job description uses it. */
  count: number;
};

/**
 * The job's keywords: every word that is not a stop word, most used first
 * (ties keep the order they first appear in), at most `max`.
 */
export function extractKeywords(
  jobText: string,
  max = MAX_KEYWORDS,
): Keyword[] {
  const byKey = new Map<string, Keyword>();
  for (const word of tokenize(jobText)) {
    if (STOP_WORDS.has(word)) continue;
    const key = normalizeToken(word);
    if (STOP_WORDS.has(key)) continue;
    const seen = byKey.get(key);
    if (seen) seen.count += 1;
    else byKey.set(key, { key, label: word, count: 1 });
  }
  // Array.sort is stable, so equal counts keep first-appearance order.
  return [...byKey.values()].sort((a, b) => b.count - a.count).slice(0, max);
}

export type AtsScore = {
  /** 0 to 100: the share of the job's keywords found in the resume. */
  score: number;
  matched: string[];
  missing: string[];
  totalKeywords: number;
};

export function scoreResume(resumeText: string, jobText: string): AtsScore {
  const keywords = extractKeywords(jobText);
  const resumeWords = new Set(tokenize(resumeText).map(normalizeToken));

  const matched: string[] = [];
  const missing: string[] = [];
  for (const keyword of keywords) {
    (resumeWords.has(keyword.key) ? matched : missing).push(keyword.label);
  }

  const score = keywords.length
    ? Math.round((matched.length / keywords.length) * 100)
    : 0;
  return { score, matched, missing, totalKeywords: keywords.length };
}
