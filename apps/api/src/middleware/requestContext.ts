import type { NextFunction, Request, Response } from 'express';
import { nanoid } from 'nanoid';
import { requestLogger } from '../lib/logger.js';

/**
 * Assigns a request id, attaches a contextual logger and emits one
 * structured log line per request on completion.
 */
export function requestContext(req: Request, res: Response, next: NextFunction): void {
  const id = (req.headers['x-request-id'] as string | undefined) ?? nanoid(12);
  req.id = id;
  req.log = requestLogger(id);
  res.setHeader('x-request-id', id);

  const startedAt = process.hrtime.bigint();
  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'http';
    req.log.log(level, `${req.method} ${req.originalUrl} ${res.statusCode}`, {
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      durationMs: Math.round(durationMs * 10) / 10,
      userId: req.user?.sub,
    });
  });

  next();
}
