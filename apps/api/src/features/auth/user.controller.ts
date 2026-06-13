import type { Request, Response } from 'express';
import { changeRoleSchema } from '@worksphere/shared';
import { asyncHandler, ok } from '../../lib/http.js';
import * as userService from './user.service.js';

export const listUsersHandler = asyncHandler(async (req: Request, res: Response) => {
  const { search, page, pageSize } = req.query as Record<string, string>;
  const result = await userService.listUsers({
    search,
    page: page ? Number(page) : 1,
    pageSize: pageSize ? Number(pageSize) : 20,
  });
  ok(res, result.items, result.meta);
});

export const changeRoleHandler = asyncHandler(async (req: Request, res: Response) => {
  const user = await userService.changeRole(
    req.user!.sub,
    req.user!.email,
    req.user!.role,
    req.params['id']!,
    req.body,
  );
  ok(res, user);
});

export const setStatusHandler = asyncHandler(async (req: Request, res: Response) => {
  const user = await userService.setStatus(
    req.user!.sub,
    req.user!.email,
    req.user!.role,
    req.params['id']!,
    req.body,
  );
  ok(res, user);
});
