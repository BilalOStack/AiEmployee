import type { AccessTokenPayload } from '@worksphere/shared';
import type { Logger } from 'winston';

declare global {
  namespace Express {
    interface Request {
      /** Set by requestContext middleware. */
      id: string;
      log: Logger;
      /** Set by authenticate middleware. */
      user?: AccessTokenPayload;
    }
  }
}

export {};
