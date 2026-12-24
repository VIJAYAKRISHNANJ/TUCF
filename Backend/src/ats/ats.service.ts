import {
  BadRequestException,
  Injectable,
  UnprocessableEntityException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthenticatedUser } from '../auth/authenticated-user';
import { getEffectivePlan } from '../common/plans';
import { scoreResume } from './keywords';
import { PdfTextService } from './pdf-text.service';

const PDF_MAGIC = Buffer.from('%PDF-');

/** How many past results GET /ats/results returns. */
export const HISTORY_SIZE = 10;

export type UploadedPdf = { buffer: Buffer; size: number };

/** First line of the job description, shortened: a label for the history. */
export function jobTitleOf(jobDescription: string) {
  const firstLine =
    jobDescription
      .split('\n')
      .map((line) => line.trim())
      .find(Boolean) ?? 'Job description';
  return firstLine.length > 80 ? `${firstLine.slice(0, 77)}...` : firstLine;
}

const RESULT_FIELDS = {
  id: true,
  jobTitle: true,
  score: true,
  matched: true,
  missing: true,
  related: true,
  semantic: true,
  createdAt: true,
} satisfies Prisma.AtsResultSelect;

@Injectable()
export class AtsService {
  constructor(
    private readonly pdfText: PdfTextService,
    private readonly prisma: PrismaService,
  ) {}

  async analyze(
    user: AuthenticatedUser,
    file: UploadedPdf | undefined,
    jobDescription: string,
  ) {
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

    // Semantic (similar word) matching is a Pro feature (FRD ATS-03).
    const semantic = getEffectivePlan(user).plan === 'PRO';
    const result = scoreResume(text, jobDescription, { semantic });

    const saved = await this.prisma.atsResult.create({
      data: {
        userId: user.id,
        jobTitle: jobTitleOf(jobDescription),
        score: result.score,
        matched: result.matched,
        missing: result.missing,
        related: result.related,
        semantic,
      },
      select: { id: true, jobTitle: true, createdAt: true },
    });

    return { ...saved, ...result };
  }

  /** The user's latest results, newest first. */
  history(userId: string) {
    return this.prisma.atsResult.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: HISTORY_SIZE,
      select: RESULT_FIELDS,
    });
  }
}
