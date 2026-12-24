import PDFDocument from 'pdfkit';
import { PdfTextService } from './pdf-text.service';

function makePdf(lines: string[]): Promise<Buffer> {
  return new Promise((resolve) => {
    const doc = new PDFDocument({ size: 'A4' });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    lines.forEach((line, i) => {
      if (i > 0) doc.addPage();
      doc.text(line);
    });
    doc.end();
  });
}

describe('PdfTextService', () => {
  const service = new PdfTextService();

  it('reads the text of every page', async () => {
    const text = await service.extract(
      await makePdf(['Asha Rao, React developer', 'Projects: TUCF']),
    );
    expect(text).toContain('Asha Rao, React developer');
    expect(text).toContain('Projects: TUCF');
  });

  // pdf-parse 1.1.1 failed on about 1 in 8 of these ("bad XRef entry").
  it('reads 30 different valid PDFs without a single failure', async () => {
    for (let i = 0; i < 30; i++) {
      const text = await service.extract(
        await makePdf([`Frontend developer. React and TypeScript. ${i}`]),
      );
      expect(text).toContain(`TypeScript. ${i}`);
    }
  }, 30_000);

  it('throws on bytes that only start like a PDF', async () => {
    await expect(
      service.extract(Buffer.from('%PDF-1.4 not really')),
    ).rejects.toThrow();
  });
});
