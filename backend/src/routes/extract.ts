import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { extractPdfText } from '../services/pdfText.js';
import { AllProvidersFailedError, extractWithFallback, TotalTimeoutError } from '../services/llm/index.js';

export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'application/pdf') cb(null, true);
    else cb(new UnsupportedTypeError());
  },
});

class UnsupportedTypeError extends Error {
  constructor() {
    super('Only PDF files (application/pdf) are accepted');
  }
}

export const extractRouter = Router();

extractRouter.post(
  '/extract',
  (req: Request, res: Response, next: NextFunction) => {
    upload.single('file')(req, res, (err: unknown) => {
      if (!err) return next();
      if (err instanceof UnsupportedTypeError) {
        return res.status(415).json({ success: false, error: err.message });
      }
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(413).json({ success: false, error: 'File too large (max 10 MB)' });
        }
        return res.status(400).json({ success: false, error: `Upload error: ${err.message}. Send one PDF in the "file" field.` });
      }
      return next(err);
    });
  },
  async (req: Request, res: Response) => {
    const file = req.file;
    if (!file) {
      return res.status(400).json({ success: false, error: 'No file uploaded. Send a PDF in the "file" form field.' });
    }
    // Check magic bytes too: a client can lie about the mimetype
    if (file.buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
      return res.status(415).json({ success: false, error: 'Uploaded file is not a valid PDF' });
    }

    let text = '';
    try {
      text = await extractPdfText(file.buffer);
    } catch (err) {
      console.warn(`[extract] PDF text extraction failed (${(err as Error).message}); relying on PDF-capable providers`);
    }
    console.log(`[extract] "${file.originalname}" ${file.size} bytes, ${text.length} chars of text`);

    try {
      const result = await extractWithFallback({ pdfBuffer: file.buffer, text });
      return res.json({ success: true, data: result.data, provider: result.provider });
    } catch (err) {
      if (err instanceof TotalTimeoutError) {
        return res.status(504).json({ success: false, error: 'AI extraction took too long. Please try again.' });
      }
      if (err instanceof AllProvidersFailedError) {
        return res.status(502).json({
          success: false,
          error: 'All AI providers failed',
          details: err.attempts.map((a) => ({
            provider: a.provider,
            keyIndex: a.keyIndex,
            reason: a.kind,
            message: a.message,
          })),
        });
      }
      console.error('[extract] unexpected error', err);
      return res.status(500).json({ success: false, error: 'Unexpected server error during extraction' });
    }
  }
);
