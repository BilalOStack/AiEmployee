/**
 * Thin HTTP layer for /attendance — extracts validated input, delegates to
 * the service and shapes the standard envelope. No business logic here.
 */
import type { Request, Response } from 'express';
import type {
  AdjustAttendanceInput,
  AttendanceListQuery,
  CheckInInput,
  CheckOutInput,
  MonthlyReportQuery,
  PaginationMeta,
} from '@worksphere/shared';
import { asyncHandler, created, ok } from '../../lib/http.js';
import * as attendanceService from './attendance.service.js';

function pageMeta(total: number, page: number, pageSize: number): PaginationMeta {
  return { total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

export const checkIn = asyncHandler(async (req: Request, res: Response) => {
  const doc = await attendanceService.checkIn(req.user!, req.body as CheckInInput, req);
  created(res, doc);
});

export const checkOut = asyncHandler(async (req: Request, res: Response) => {
  const doc = await attendanceService.checkOut(req.user!, req.body as CheckOutInput, req);
  ok(res, doc);
});

export const today = asyncHandler(async (req: Request, res: Response) => {
  const doc = await attendanceService.today(req.user!);
  ok(res, doc);
});

export const list = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as AttendanceListQuery;
  const { items, total } = await attendanceService.list(req.user!, query);
  ok(res, items, pageMeta(total, query.page, query.pageSize));
});

export const report = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as MonthlyReportQuery;
  const summaries = await attendanceService.report(req.user!, query);
  ok(res, summaries);
});

export const adjust = asyncHandler(async (req: Request, res: Response) => {
  const doc = await attendanceService.adjust(req.user!, req.body as AdjustAttendanceInput, req);
  ok(res, doc);
});
