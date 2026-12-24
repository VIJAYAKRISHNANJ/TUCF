/** One saved analysis, as GET /ats/results and POST /ats/analyze return it. */
export type AtsResult = {
  id: string;
  jobTitle: string;
  score: number;
  matched: string[];
  missing: string[];
  /** Pro only: missing keywords with a similar word in the resume (half credit). */
  related: { keyword: string; foundAs: string }[];
  semantic: boolean;
  createdAt: string;
};

/** Same limits as the server (src/ats/upload.ts and the DTO). */
export const MAX_RESUME_BYTES = 2 * 1024 * 1024;
export const MIN_JOB_LENGTH = 30;
export const MAX_JOB_LENGTH = 20_000;

/** A reason the file can't be sent, or null when it looks fine. */
export function fileProblem(file: File | null): string | null {
  if (!file) return 'Choose your resume PDF.';
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!isPdf) return 'Only PDF files are accepted.';
  if (file.size > MAX_RESUME_BYTES) return 'The file is over 2 MB. Export a smaller PDF.';
  return null;
}

/** Word for a score band, also used for the gauge colour. */
export function bandOf(score: number): 'strong' | 'fair' | 'weak' {
  if (score >= 70) return 'strong';
  if (score >= 40) return 'fair';
  return 'weak';
}
