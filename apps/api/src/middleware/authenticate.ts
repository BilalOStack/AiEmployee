import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { AccessTokenPayload } from '@worksphere/shared';
import { env } from '../config/env.js';
import { UnauthorizedError } from '../lib/errors.js';

/**
 * Verifies the API access token (Bearer header). On success, req.user
 * carries { sub, email, role, employeeId } for downstream authorization.
 */
export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    next(new UnauthorizedError('Missing access token'));
    return;
  }

  const token = header.slice('Bearer '.length);
  try {
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
    if (payload.type !== 'access') {
      throw new UnauthorizedError('Invalid token type');
    }
    req.user = payload;
    req.log = req.log.child({ userId: payload.sub });
    next();
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      next(new UnauthorizedError('Access token expired', 'TOKEN_EXPIRED'));
      return;
    }
    next(new UnauthorizedError('Invalid access token'));
  }
}
