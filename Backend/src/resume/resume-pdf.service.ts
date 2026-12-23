import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import type { ResumeSections } from './resume.service';

const INK = '#0f172a';
const MUTED = '#475569';
const ACCENT = '#4338ca';

/** A safe file name from the resume title: "Frontend CV" -> "frontend-cv.pdf". */
export function pdfFileName(title: string) {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${slug || 'resume'}.pdf`;
}

/**
 * Draws a one-column resume with pdfkit. Returns the document, which is a
 * readable stream: the caller pipes it to the HTTP response, so the PDF is
 * sent while it is being written instead of being held in memory.
 */
@Injectable()
export class ResumePdfService {
  render(title: string, s: ResumeSections): PDFKit.PDFDocument {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 50,
      info: {
        Title: title,
        Author: s.personal.fullName || 'TUCF user',
        Creator: 'TUCF',
      },
    });
    const width = doc.page.width - 100;

    // Header
    doc
      .font('Helvetica-Bold')
      .fontSize(22)
      .fillColor(INK)
      .text(s.personal.fullName || 'Your name');
    if (s.personal.headline) {
      doc
        .font('Helvetica')
        .fontSize(12)
        .fillColor(MUTED)
        .text(s.personal.headline);
    }
    const contact = [
      s.personal.email,
      s.personal.phone,
      s.personal.location,
      s.personal.website,
    ].filter(Boolean);
    if (contact.length) {
      doc
        .moveDown(0.3)
        .fontSize(9)
        .fillColor(MUTED)
        .text(contact.join('  ·  '));
    }
    doc
      .moveDown(0.6)
      .strokeColor('#cbd5e1')
      .moveTo(50, doc.y)
      .lineTo(50 + width, doc.y)
      .stroke()
      .moveDown(0.6);

    const heading = (text: string) =>
      doc
        .moveDown(0.6)
        .font('Helvetica-Bold')
        .fontSize(10)
        .fillColor(ACCENT)
        .text(text.toUpperCase(), { characterSpacing: 1 })
        .moveDown(0.2);

    const entry = (main: string, when: string, details?: string) => {
      const y = doc.y;
      doc
        .font('Helvetica-Bold')
        .fontSize(11)
        .fillColor(INK)
        .text(main, {
          width: width - 120,
        });
      const afterMain = doc.y;
      if (when) {
        doc
          .font('Helvetica')
          .fontSize(9)
          .fillColor(MUTED)
          .text(when, 50 + width - 120, y, { width: 120, align: 'right' });
      }
      doc.x = 50;
      doc.y = Math.max(afterMain, doc.y);
      if (details) {
        doc
          .font('Helvetica')
          .fontSize(10)
          .fillColor(INK)
          .text(details, { width });
      }
      doc.moveDown(0.4);
    };
    const period = (a?: string, b?: string) =>
      [a, b].filter(Boolean).join(' – ');

    if (s.summary) {
      doc
        .font('Helvetica')
        .fontSize(10.5)
        .fillColor(INK)
        .text(s.summary, { width });
    }

    if (s.experience.length) {
      heading('Experience');
      for (const e of s.experience) {
        entry(
          [e.role, e.company].filter(Boolean).join(' · ') || 'Experience',
          period(e.start, e.end),
          e.details,
        );
      }
    }

    if (s.education.length) {
      heading('Education');
      for (const e of s.education) {
        entry(
          [e.degree, e.school].filter(Boolean).join(' · ') || 'Education',
          period(e.start, e.end),
          e.details,
        );
      }
    }

    if (s.projects.length) {
      heading('Projects');
      for (const p of s.projects) {
        entry(
          [p.name, p.link].filter(Boolean).join(' · ') || 'Project',
          '',
          p.details,
        );
      }
    }

    if (s.skills.length) {
      heading('Skills');
      doc
        .font('Helvetica')
        .fontSize(10.5)
        .fillColor(INK)
        .text(s.skills.join(', '), { width });
    }

    doc.end();
    return doc;
  }
}
