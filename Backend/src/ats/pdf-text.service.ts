import { Injectable } from '@nestjs/common';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.js';
import type { TextItem } from 'pdfjs-dist/types/src/display/api';

/** Pages read at most: a resume is 1 to 3, and this caps the work per upload. */
export const MAX_PAGES = 10;

/**
 * Reads the text out of a PDF with Mozilla's pdf.js (pdfjs-dist 3.x legacy
 * build, which is CommonJS and runs in Node and Jest). Its own class so tests
 * can replace it.
 *
 * Phase 22 replaced pdf-parse 1.1.1 here: the 2018 pdf.js it bundles failed
 * on about 1 in 8 valid PDFs ("bad XRef entry").
 */
@Injectable()
export class PdfTextService {
  async extract(pdf: Buffer): Promise<string> {
    const doc = await getDocument({
      // pdf.js wants its own copy of the bytes as a plain Uint8Array.
      data: new Uint8Array(pdf),
      isEvalSupported: false, // never compile code found in a PDF
      disableFontFace: true,
      useSystemFonts: false,
      verbosity: 0, // errors only
    }).promise;

    try {
      const pages: string[] = [];
      for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGES); n++) {
        const page = await doc.getPage(n);
        const content = await page.getTextContent();
        pages.push(
          content.items
            .map((item) => {
              const text = item as TextItem;
              return typeof text.str === 'string'
                ? text.str + (text.hasEOL ? '\n' : ' ')
                : '';
            })
            .join(''),
        );
      }
      return pages.join('\n');
    } finally {
      await doc.destroy();
    }
  }
}
