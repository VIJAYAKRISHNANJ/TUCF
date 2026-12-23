import { pdfInfo } from '../../test/pdf-info';
import { normalizeSections } from './resume.service';
import { pdfFileName, ResumePdfService } from './resume-pdf.service';

/** Reads the whole PDF stream into one buffer. */
function collect(doc: NodeJS.ReadableStream): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
}

describe('ResumePdfService', () => {
  const sections = normalizeSections({
    personal: { fullName: 'Asha Rao', headline: 'Frontend developer' },
    summary: 'I build fast React apps.',
    experience: [
      { company: 'Acme', role: 'Intern', start: '2025', end: '2026' },
    ],
    education: [{ school: 'Anna University', degree: 'B.E.' }],
    projects: [{ name: 'TUCF', link: 'https://example.com' }],
    skills: ['React', 'TypeScript'],
  });

  it('writes a complete PDF with the user’s name as its author', async () => {
    const pdf = await collect(
      new ResumePdfService().render('Frontend CV', sections),
    );

    expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    expect(pdf.toString('latin1').trimEnd().endsWith('%%EOF')).toBe(true);
    expect(pdfInfo(pdf.toString('latin1'), 'Author')).toBe('Asha Rao');
    expect(pdfInfo(pdf.toString('latin1'), 'Title')).toBe('Frontend CV');
    expect(pdf.length).toBeGreaterThan(1000);
  });

  it('copes with an empty resume', async () => {
    const pdf = await collect(
      new ResumePdfService().render('Empty', normalizeSections({})),
    );
    expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  });
});

describe('pdfFileName', () => {
  it.each([
    ['Frontend CV', 'frontend-cv.pdf'],
    ['  React / Node — 2026!  ', 'react-node-2026.pdf'],
    ['பயோடேட்டா', 'resume.pdf'],
    ['"; rm -rf /', 'rm-rf.pdf'],
  ])('%s -> %s', (title, name) => {
    expect(pdfFileName(title)).toBe(name);
  });
});
