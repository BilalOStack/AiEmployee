import type { Request, Response } from 'express';
import { asyncHandler, created, ok } from '../../lib/http.js';
import * as authService from './auth.service.js';

export const registerHandler = asyncHandler(async (req: Request, res: Response) => {
  const session = await authService.register(req.body, req.ip);
  created(res, session);
});

export const loginHandler = asyncHandler(async (req: Request, res: Response) => {
  const session = await authService.login(req.body, req.ip);
  ok(res, session);
});

export const refreshHandler = asyncHandler(async (req: Request, res: Response) => {
  const tokens = await authService.refresh(req.body.refreshToken as string);
  ok(res, tokens);
});

export const logoutHandler = asyncHandler(async (req: Request, res: Response) => {
  await authService.logout(req.user!.sub, req.body.refreshToken as string);
  ok(res, { ok: true });
});

export const forgotPasswordHandler = asyncHandler(async (req: Request, res: Response) => {
  await authService.forgotPassword(req.body.email as string);
  ok(res, { ok: true });
});

export const resendVerificationHandler = asyncHandler(async (req: Request, res: Response) => {
  await authService.resendVerification(req.user!.sub);
  ok(res, { ok: true });
});

export const meHandler = asyncHandler(async (req: Request, res: Response) => {
  const user = await authService.me(req.user!.sub);
  ok(res, user);
});
