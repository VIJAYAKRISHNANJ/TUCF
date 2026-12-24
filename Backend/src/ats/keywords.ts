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
  teams understanding use using want wanted hiring seeking well within work working year years`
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
 * ss, us or sis (class, status, analysis), the names above, and names with
 * dots or symbols (node.js, c#) are left alone.
 */
export function normalizeToken(word: string): string {
  if (
    word.length > 3 &&
    /^[a-z]+$/.test(word) &&
    word.endsWith('s') &&
    !/(ss|us|sis)$/.test(word) &&
    !NO_STEM.has(word)
  ) {
    return word.slice(0, -1);
  }
  return word;
}

/**
 * Different spellings of the same skill (Phase 22). Both the job and the
 * resume are mapped through this, so "JS" in one matches "JavaScript" in the
 * other. Keys are words as `tokenize` returns them.
 */
export const SYNONYMS: Record<string, string> = {
  js: 'javascript',
  ecmascript: 'javascript',
  ts: 'typescript',
  reactjs: 'react',
  'react.js': 'react',
  node: 'node.js',
  nodejs: 'node.js',
  'vue.js': 'vue',
  vuejs: 'vue',
  nextjs: 'next.js',
  postgres: 'postgresql',
  psql: 'postgresql',
  mongo: 'mongodb',
  k8s: 'kubernetes',
  golang: 'go',
  py: 'python',
  'c#.net': 'c#',
  csharp: 'c#',
  gcp: 'google-cloud',
};

/** The form a word is matched by: synonyms first, then the stemmer. */
export function canonical(word: string): string {
  return SYNONYMS[word] ?? normalizeToken(word);
}

export type Keyword = {
  /** The canonical form used for matching. */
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
    const key = canonical(word);
    if (STOP_WORDS.has(key)) continue;
    const seen = byKey.get(key);
    if (seen) seen.count += 1;
    else byKey.set(key, { key, label: word, count: 1 });
  }
  // Array.sort is stable, so equal counts keep first-appearance order.
  return [...byKey.values()].sort((a, b) => b.count - a.count).slice(0, max);
}

/**
 * How much a keyword counts: the number of times the job uses it, capped at
 * 3, so a word repeated ten times can't decide the whole score.
 */
export const weightOf = (keyword: Keyword) => Math.min(keyword.count, 3);

/** Character trigrams of a word, with # marking its start and end. */
export function trigrams(word: string): Map<string, number> {
  const padded = `#${word}#`;
  const grams = new Map<string, number>();
  for (let i = 0; i + 3 <= padded.length; i++) {
    const gram = padded.slice(i, i + 3);
    grams.set(gram, (grams.get(gram) ?? 0) + 1);
  }
  return grams;
}

/**
 * Cosine similarity of two words' trigram vectors: 1 for the same word, 0 for
 * words with no trigram in common. "analytics" vs "analytical" is about 0.74;
 * "java" vs "javascript" about 0.47.
 */
export function similarity(a: string, b: string): number {
  const va = trigrams(a);
  const vb = trigrams(b);
  let dot = 0;
  for (const [gram, n] of va) dot += n * (vb.get(gram) ?? 0);
  const norm = (v: Map<string, number>) =>
    Math.sqrt([...v.values()].reduce((sum, n) => sum + n * n, 0));
  return dot / (norm(va) * norm(vb));
}

/** Words at least this similar count as related (half credit). */
export const RELATED_THRESHOLD = 0.55;

export type AtsScore = {
  /**
   * 0 to 100: the weighted share of the job's keywords found in the resume.
   * A related word (semantic matching) earns half of its keyword's weight.
   */
  score: number;
  matched: string[];
  missing: string[];
  /** Missing keywords with a similar word in the resume (Pro only). */
  related: { keyword: string; foundAs: string }[];
  totalKeywords: number;
  /** Whether semantic (similar word) matching was used. */
  semantic: boolean;
};

export function scoreResume(
  resumeText: string,
  jobText: string,
  { semantic = false } = {},
): AtsScore {
  const keywords = extractKeywords(jobText);
  const resumeWords = new Set(tokenize(resumeText).map(canonical));

  const matched: string[] = [];
  const missing: string[] = [];
  const related: AtsScore['related'] = [];
  let earned = 0;
  let total = 0;

  for (const keyword of keywords) {
    const weight = weightOf(keyword);
    total += weight;
    if (resumeWords.has(keyword.key)) {
      matched.push(keyword.label);
      earned += weight;
      continue;
    }
    const near = semantic ? closestWord(keyword.key, resumeWords) : null;
    if (near) {
      related.push({ keyword: keyword.label, foundAs: near });
      earned += weight / 2;
    } else {
      missing.push(keyword.label);
    }
  }

  return {
    score: total ? Math.round((earned / total) * 100) : 0,
    matched,
    missing,
    related,
    totalKeywords: keywords.length,
    semantic,
  };
}

/** The resume word most similar to `key`, if any reaches the threshold. */
function closestWord(key: string, words: Set<string>): string | null {
  if (key.length < 4) return null; // "go" vs "goal" says nothing
  let best: string | null = null;
  let bestScore = RELATED_THRESHOLD;
  for (const word of words) {
    if (word.length < 4 || STOP_WORDS.has(word)) continue;
    const score = similarity(key, word);
    if (score >= bestScore) {
      best = word;
      bestScore = score;
    }
  }
  return best;
}
