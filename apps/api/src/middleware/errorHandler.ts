import type { NextFunction, Request, Response } from 'express';
import type { ApiError } from '@worksphere/shared';
import { isProd } from '../config/env.js';
import { AppError, NotFoundError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new NotFoundError(`Route ${req.method} ${req.path}`));
}

/** Global error middleware — the only place errors become HTTP responses. */
export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const log = req.log ?? logger;

  if (err instanceof AppError) {
    if (!err.isOperational || err.statusCode >= 500) {
      log.error(err.message, { code: err.code, stack: err.stack });
    }
    const body: ApiError = {
      success: false,
      error: { code: err.code, message: err.message, details: err.details },
    };
    res.status(err.statusCode).json(body);
    return;
  }

  // Unexpected — log full stack, return an opaque 500.
  const message = err instanceof Error ? err.message : String(err);
  log.error(`Unhandled error: ${message}`, {
    stack: err instanceof Error ? err.stack : undefined,
  });

  const body: ApiError = {
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: isProd ? 'An unexpected error occurred' : message,
    },
  };
  res.status(500).json(body);
}
