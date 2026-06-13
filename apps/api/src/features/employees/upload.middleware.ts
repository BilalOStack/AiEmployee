import type { NextFunction, Request, RequestHandler, Response } from 'express';
import multer from 'multer';
import { BadRequestError } from '../../lib/errors.js';

export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

/** pdf, png, jpg/jpeg, docx — everything else is rejected with a 400. */
const ALLOWED_MIME_TYPES = new Set<string>([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_DOCUMENT_SIZE_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
      return;
    }
    cb(
      new BadRequestError(
        `Unsupported file type "${file.mimetype}". Allowed: pdf, png, jpg/jpeg, docx`,
      ),
    );
  },
}).single('file');

/**
 * `multer(...).single('file')` wrapped so multer's own errors (e.g. the
 * 10 MB size limit) surface as our 400 envelope instead of an opaque 500.
 */
export const uploadSingleDocument: RequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  upload(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      next(
        new BadRequestError(
          err.code === 'LIMIT_FILE_SIZE' ? 'File exceeds the 10 MB limit' : err.message,
        ),
      );
      return;
    }
    if (err instanceof Error) {
      next(err);
      return;
    }
    next();
  });
};
