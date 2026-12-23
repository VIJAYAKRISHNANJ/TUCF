# Phase 20 — Resume PDF export

**Result:** `GET /resumes/:id/pdf` builds an A4 PDF with `pdfkit` and streams it back as a download. The headers are `Content-Type: application/pdf` and `Content-Disposition: attachment; filename="frontend-cv.pdf"`. It is locked with `@RequirePlan('STARTER')`: Free users get 403, and other people's resumes get 404. The editor has a **Download PDF** button. It saves pending edits first, then downloads. On a 403 it shows the Upgrade required box. The old `/resume/export` stub is gone.

**Version note:** `pdfkit` is pinned to 0.20.x. Version 0.21 needs `fontkit` 3, which is ESM-only and breaks Jest.

## Questions to answer in your own words

1. `render()` returns the `PDFDocument`, which is a **stream**, and the controller wraps it in `StreamableFile`. What's the difference between streaming it and building the whole PDF in memory first? When would it matter?
2. What do `Content-Type` and `Content-Disposition: attachment` each tell the browser? What happens with `inline` instead?
3. `pdfFileName` turns the title into a safe name (`"; rm -rf /` → `rm-rf.pdf`). Why must a user-chosen title never go straight into a header?
4. The browser asks for the PDF with `responseType: 'blob'`, then builds a link with `URL.createObjectURL`. Why can't it just set `window.location` to `/api/resumes/:id/pdf`? (Hint: the token.)
5. Why does **Download PDF** call `save()` before downloading?
6. The tests can't "look" at the PDF, so they check `%PDF-` at the start, `%%EOF` at the end, and the document's Author. What would a better automated check be, and what would it cost?
7. A Free user sees the Download button and gets the upgrade box only after clicking. Would hiding the button be better? Argue both sides.

## Try it yourself

- Open a resume, click **Download PDF**, open the file
- Let your trial end (`subscriptionEnd` in the past in `npx prisma studio`) and click it again
