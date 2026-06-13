import type { Request, Response } from 'express';
import { broadcastSchema, registerFcmTokenSchema } from '@worksphere/shared';
import { asyncHandler, ok } from '../../lib/http.js';
import * as notifService from './notification.service.js';

export const listHandler = asyncHandler(async (req: Request, res: Response) => {
  const { page, pageSize, unreadOnly } = req.query as Record<string, string>;
  const result = await notifService.listNotifications(req.user!.sub, {
    page: page ? Number(page) : 1,
    pageSize: pageSize ? Number(pageSize) : 20,
    unreadOnly: unreadOnly === 'true',
  });
  ok(res, result.items, result.meta);
});

export const unreadCountHandler = asyncHandler(async (req: Request, res: Response) => {
  const count = await notifService.getUnreadCount(req.user!.sub);
  ok(res, { count });
});

export const markReadHandler = asyncHandler(async (req: Request, res: Response) => {
  const notif = await notifService.markRead(req.params['id']!, req.user!.sub);
  ok(res, notif);
});

export const markAllReadHandler = asyncHandler(async (req: Request, res: Response) => {
  await notifService.markAllRead(req.user!.sub);
  ok(res, { ok: true });
});

export const registerTokenHandler = asyncHandler(async (req: Request, res: Response) => {
  await notifService.registerToken(req.user!.sub, req.body);
  ok(res, { ok: true });
});

export const broadcastHandler = asyncHandler(async (req: Request, res: Response) => {
  const result = await notifService.broadcast(req.body, req.user!);
  ok(res, result);
});
