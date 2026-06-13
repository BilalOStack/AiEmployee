import type { NextFunction, Request, Response } from 'express';
import type { ZodSchema } from 'zod';
import { ValidationError } from '../lib/errors.js';

type Source = 'body' | 'query' | 'params';

/**
 * Validates and *replaces* the chosen request part with the parsed result,
 * so handlers receive coerced, defaulted, typed data.
 */
export function validate(schema: ZodSchema, source: Source = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      next(
        new ValidationError(
          result.error.issues.map((i) => ({
            field: i.path.join('.'),
            message: i.message,
          })),
        ),
      );
      return;
    }
    // Express 5 makes req.query a getter; assign via defineProperty to stay compatible.
    Object.defineProperty(req, source, { value: result.data, writable: true });
    next();
  };
}
