import { Router } from 'express';
import { forgotPasswordSchema, refreshTokenSchema, registerExchangeSchema, sessionExchangeSchema } from '@worksphere/shared';
import { authenticate } from '../../middleware/authenticate.js';
import { authLimiter } from '../../middleware/rateLimit.js';
import { validate } from '../../middleware/validate.js';
import {
  forgotPasswordHandler,
  loginHandler,
  logoutHandler,
  meHandler,
  refreshHandler,
  registerHandler,
  resendVerificationHandler,
} from './auth.controller.js';

export const authRouter = Router();

authRouter.post('/register', authLimiter, validate(registerExchangeSchema), registerHandler);
authRouter.post('/session', authLimiter, validate(sessionExchangeSchema), loginHandler);
authRouter.post('/refresh', validate(refreshTokenSchema), refreshHandler);
authRouter.post('/logout', authenticate, validate(refreshTokenSchema), logoutHandler);
authRouter.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), forgotPasswordHandler);
authRouter.post('/verify-email/resend', authenticate, resendVerificationHandler);
authRouter.get('/me', authenticate, meHandler);
