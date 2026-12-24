import {
  extractKeywords,
  normalizeToken,
  RELATED_THRESHOLD,
  scoreResume,
  similarity,
  tokenize,
} from './keywords';

const JOB = `We need a React developer with TypeScript, Node.js and PostgreSQL.
React experience is required. Knowledge of Docker is a plus.`;

describe('tokenize', () => {
  it('keeps tech names like c++, c# and node.js and drops end-of-sentence dots', () => {
    expect(tokenize('C++, C# and Node.js. Then AWS.')).toEqual([
      'c++',
      'c#',
      'and',
      'node.js',
      'then',
      'aws',
    ]);
  });

  it('drops numbers and one-letter words', () => {
    expect(tokenize('5 years of R and a 2024 Go project')).toEqual([
      'years',
      'of',
      'and',
      'go',
      'project',
    ]);
  });
});

describe('normalizeToken', () => {
  it.each([
    ['apis', 'api'],
    ['databases', 'database'],
    ['class', 'class'],
    ['redis', 'redis'],
    ['analysis', 'analysis'],
    ['status', 'status'],
    ['aws', 'aws'],
    ['node.js', 'node.js'],
  ])('%s -> %s', (word, expected) => {
    expect(normalizeToken(word)).toBe(expected);
  });
});

describe('extractKeywords', () => {
  it('skips stop words and filler and puts the most used word first', () => {
    expect(extractKeywords(JOB).map((k) => k.label)).toEqual([
      'react',
      'developer',
      'typescript',
      'node.js',
      'postgresql',
      'docker',
    ]);
  });

  it('counts plurals and singulars as one keyword', () => {
    const [api] = extractKeywords('Design REST APIs. Document every API.');
    expect(api).toMatchObject({ key: 'api', label: 'apis', count: 2 });
  });

  it('stops at the maximum', () => {
    const many = Array.from({ length: 50 }, (_, i) => `tool${i}x`).join(' ');
    expect(extractKeywords(many, 30)).toHaveLength(30);
  });
});

describe('scoreResume', () => {
  it('weights keywords by how often the job uses them', () => {
    // react is used twice (weight 2), the other five once: 7 in all.
    const resume = 'Built React apps in TypeScript for three years.';
    expect(scoreResume(resume, JOB)).toEqual({
      score: 43, // (2 + 1) / 7
      matched: ['react', 'typescript'],
      missing: ['developer', 'node.js', 'postgresql', 'docker'],
      related: [],
      totalKeywords: 6,
      semantic: false,
    });
  });

  it('caps a keyword weight at 3, so repeating a word cannot decide everything', () => {
    const job = 'Python python python python python. Excel.';
    expect(scoreResume('Python', job).score).toBe(75); // 3 / 4, not 5 / 6
    expect(scoreResume('Excel', job).score).toBe(25);
  });

  it('gives 100 when every keyword is there, whatever the case or plural', () => {
    const resume =
      'REACT DEVELOPER. TypeScript, Node.js, PostgreSQL databases and Dockers.';
    expect(scoreResume(resume, JOB).score).toBe(100);
  });

  it('matches common spellings of the same skill', () => {
    const job = 'JavaScript, TypeScript, Node.js, PostgreSQL and Kubernetes.';
    const resume = 'Wrote JS and TS on Node with Postgres, deployed on k8s.';
    const result = scoreResume(resume, job);
    expect(result.score).toBe(100);
    expect(result.matched).toEqual([
      'javascript',
      'typescript',
      'node.js',
      'postgresql',
      'kubernetes',
    ]);
  });

  it('scores a resume that matches the job above an unrelated one', () => {
    const good = 'React developer: TypeScript, Node.js, PostgreSQL, Docker.';
    const unrelated = 'Chef. Pastry, bread, menus and kitchen hygiene.';
    const goodScore = scoreResume(good, JOB).score;
    const badScore = scoreResume(unrelated, JOB).score;
    expect(goodScore).toBeGreaterThan(badScore);
    expect(badScore).toBe(0);
  });

  it('gives 0, not NaN, when the job has no keywords', () => {
    expect(scoreResume('React', 'We need a strong team.')).toEqual({
      score: 0,
      matched: [],
      missing: [],
      related: [],
      totalKeywords: 0,
      semantic: false,
    });
  });
});

describe('similarity (cosine of character trigrams)', () => {
  it('is 1 for the same word and 0 for words with nothing in common', () => {
    expect(similarity('react', 'react')).toBeCloseTo(1);
    expect(similarity('react', 'pastry')).toBe(0);
  });

  it('ranks close word forms above the threshold and different words below', () => {
    expect(similarity('analytics', 'analytical')).toBeCloseTo(0.74, 2);
    expect(similarity('management', 'manager')).toBeGreaterThan(
      RELATED_THRESHOLD,
    );
    expect(similarity('java', 'javascript')).toBeLessThan(RELATED_THRESHOLD);
  });
});

describe('semantic matching (Pro)', () => {
  const job = 'Data analytics and stakeholder management with Tableau.';
  const resume = 'Did analytical reporting as a project manager in Tableau.';

  it('is off by default: only exact keywords count', () => {
    const result = scoreResume(resume, job);
    expect(result.score).toBe(20); // tableau, 1 of 5
    expect(result.related).toEqual([]);
  });

  it('gives half credit for a similar word in the resume', () => {
    const result = scoreResume(resume, job, { semantic: true });
    expect(result.related).toEqual([
      { keyword: 'analytics', foundAs: 'analytical' },
      { keyword: 'management', foundAs: 'manager' },
    ]);
    expect(result.missing).toEqual(['data', 'stakeholder']);
    expect(result.score).toBe(40); // (1 + 0.5 + 0.5) / 5
    expect(result.semantic).toBe(true);
  });

  it('does not stretch short words: "java" is not "javascript"', () => {
    const result = scoreResume('Java and Go', 'JavaScript and Google', {
      semantic: true,
    });
    expect(result.related).toEqual([]);
    expect(result.score).toBe(0);
  });
});
