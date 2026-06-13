import type { Request, Response } from 'express';
import { asyncHandler, ok } from '../../lib/http.js';
import * as analyticsService from './analytics.service.js';

export const overviewHandler = asyncHandler(async (req: Request, res: Response) => {
  const { months, departmentId } = req.query as Record<string, string>;
  const overview = await analyticsService.getOverview(req.user!, {
    months: months ? Number(months) : 6,
    departmentId,
  });
  ok(res, overview);
});
