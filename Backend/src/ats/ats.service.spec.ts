import {
  BadRequestException,
  UnprocessableEntityException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { AtsService } from './ats.service';
import { PdfTextService } from './pdf-text.service';

const JOB = 'Looking for a React developer who knows TypeScript and Docker.';
const pdf = (body = 'rest of the file') => {
  const buffer = Buffer.from(`%PDF-1.4\n${body}`);
  return { buffer, size: buffer.length };
};

describe('AtsService', () => {
  const extract = jest.fn<Promise<string>, [Buffer]>();
  const service = new AtsService({ extract } as unknown as PdfTextService);

  beforeEach(() => {
    extract.mockReset();
  });

  it('scores the text read from the PDF', async () => {
    extract.mockResolvedValue('Senior React developer, TypeScript everywhere.');
    const result = await service.analyze(pdf(), JOB);
    expect(result.matched).toEqual(['react', 'developer', 'typescript']);
    expect(result.missing).toEqual(['docker']);
    expect(result.score).toBe(75);
  });

  it('asks for a file when none was sent (400)', async () => {
    await expect(service.analyze(undefined, JOB)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('refuses a file that only claims to be a PDF (415)', async () => {
    const fake = Buffer.from('<html>not a pdf</html>');
    await expect(
      service.analyze({ buffer: fake, size: fake.length }, JOB),
    ).rejects.toThrow(UnsupportedMediaTypeException);
    expect(extract).not.toHaveBeenCalled();
  });

  it('reports a broken PDF as 400', async () => {
    extract.mockRejectedValue(new Error('bad XRef'));
    await expect(service.analyze(pdf(), JOB)).rejects.toThrow(
      'Could not read that PDF',
    );
  });

  it('reports a PDF with no text (a scan) as 422', async () => {
    extract.mockResolvedValue('   \n ');
    await expect(service.analyze(pdf(), JOB)).rejects.toThrow(
      UnprocessableEntityException,
    );
  });
});
