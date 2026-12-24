import { UnsupportedMediaTypeException } from '@nestjs/common';
import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';

/** Largest resume PDF accepted: 2 MB (FRD ATS-01). */
export const MAX_RESUME_BYTES = 2 * 1024 * 1024;

/**
 * Upload rules for the resume field. The file stays in memory (no disk
 * writes), only one file is read, and anything bigger than 2 MB is cut off
 * by multer with a 413 before it is all read.
 *
 * The mimetype here is what the browser claims, so the service also checks
 * that the bytes really start like a PDF.
 */
export const resumeUploadOptions: MulterOptions = {
  limits: { fileSize: MAX_RESUME_BYTES, files: 1, fields: 5 },
  fileFilter: (_req, file, accept) => {
    if (file.mimetype === 'application/pdf') {
      accept(null, true);
    } else {
      accept(
        new UnsupportedMediaTypeException('Only PDF files are accepted'),
        false,
      );
    }
  },
};
