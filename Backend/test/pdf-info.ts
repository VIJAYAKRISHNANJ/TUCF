/**
 * Reads a document-info field (Author, Title…) from raw PDF text.
 * pdfkit writes "/Author 12 0 R" and, elsewhere, "12 0 obj (Asha Rao) endobj".
 */
export function pdfInfo(pdf: string, key: string): string | undefined {
  const ref = new RegExp(`/${key} (\\d+) 0 R`).exec(pdf);
  if (!ref) return undefined;
  const obj = new RegExp(`(?:^|\\n)${ref[1]} 0 obj\\s*\\(([^)]*)\\)`).exec(pdf);
  return obj?.[1];
}
