import { Injectable } from '@nestjs/common';
import pdfParse from 'pdf-parse/lib/pdf-parse.js';

/** Reads the text out of a PDF. Its own class so tests can replace it. */
@Injectable()
export class PdfTextService {
  async extract(pdf: Buffer): Promise<string> {
    // Read at most 10 pages: a resume is 1 to 3, and this caps the work.
    const result = await pdfParse(pdf, { max: 10 });
    return result.text;
  }
}
