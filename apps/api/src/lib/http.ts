import type { Response } from 'express';
import type { ApiSuccess, PaginationMeta } from '@worksphere/shared';

/** Send the standard success envelope. */
export function ok<T>(res: Response, data: T, meta?: PaginationMeta, status = 200): void {
  const body: ApiSuccess<T> = { success: true, data, ...(meta ? { meta } : {}) };
  res.status(status).json(body);
}

export function created<T>(res: Response, data: T): void {
  ok(res, data, undefined, 201);
}

export function noContent(res: Response): void {
  res.status(204).end();
}

/** Wrap async route handlers so rejections reach the error middleware. */
import type { NextFunction, Request, RequestHandler } from 'express';

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
}
