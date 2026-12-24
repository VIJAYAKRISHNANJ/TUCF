import {
  extractKeywords,
  normalizeToken,
  scoreResume,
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
  it('scores a partial match by the share of keywords found', () => {
    const resume = 'Built React apps in TypeScript for three years.';
    expect(scoreResume(resume, JOB)).toEqual({
      score: 33, // 2 of 6
      matched: ['react', 'typescript'],
      missing: ['developer', 'node.js', 'postgresql', 'docker'],
      totalKeywords: 6,
    });
  });

  it('gives 100 when every keyword is there, whatever the case or plural', () => {
    const resume =
      'REACT DEVELOPER. TypeScript, Node.js, PostgreSQL databases and Dockers.';
    expect(scoreResume(resume, JOB).score).toBe(100);
  });

  it('gives 0 for an unrelated resume', () => {
    const resume = 'Chef. Pastry, bread, menus and kitchen hygiene.';
    const result = scoreResume(resume, JOB);
    expect(result.score).toBe(0);
    expect(result.matched).toEqual([]);
  });

  it('gives 0, not NaN, when the job has no keywords', () => {
    expect(scoreResume('React', 'We need a strong team.')).toEqual({
      score: 0,
      matched: [],
      missing: [],
      totalKeywords: 0,
    });
  });
});
