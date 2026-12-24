import {
  BadRequestException,
  Injectable,
  UnprocessableEntityException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { scoreResume, type AtsScore } from './keywords';
import { PdfTextService } from './pdf-text.service';

const PDF_MAGIC = Buffer.from('%PDF-');

export type UploadedPdf = { buffer: Buffer; size: number };

@Injectable()
export class AtsService {
  constructor(private readonly pdfText: PdfTextService) {}

  async analyze(
    file: UploadedPdf | undefined,
    jobDescription: string,
  ): Promise<AtsScore> {
    if (!file) {
      throw new BadRequestException(
        'Upload your resume as a PDF in the "resume" field',
      );
    }
    // The browser's content type can be anything; the first bytes cannot lie.
    if (!file.buffer.subarray(0, PDF_MAGIC.length).equals(PDF_MAGIC)) {
      throw new UnsupportedMediaTypeException('That file is not a PDF');
    }

    let text: string;
    try {
      text = await this.pdfText.extract(file.buffer);
    } catch {
      throw new BadRequestException('Could not read that PDF');
    }
    if (text.trim().length < 20) {
      throw new UnprocessableEntityException(
        'No text found in this PDF. Is it a scanned image? Export it from your editor as a text PDF.',
      );
    }

    return scoreResume(text, jobDescription);
  }
}
