import type { Request } from 'express';
import type {
  AccessTokenPayload,
  AdjustBalanceInput,
  CalendarQuery,
  CreateLeaveRequestInput,
  LeaveListQuery,
  ReviewLeaveInput,
} from '@worksphere/shared';
import { BadRequestError, UnauthorizedError } from '../../lib/errors.js';
import { asyncHandler, created, ok } from '../../lib/http.js';
import { leaveService } from './leave.service.js';

/** GET /leave/balance query, validated in the routes file (no shared schema exists). */
interface BalanceQuery {
  employeeId?: string;
  year?: number;
}

function actor(req: Request): AccessTokenPayload {
  if (!req.user) throw new UnauthorizedError();
  return req.user;
}

function param(req: Request, name: string): string {
  const value = req.params[name];
  if (!value) throw new BadRequestError(`Missing route parameter: ${name}`);
  return value;
}

export const leaveController = {
  createRequest: asyncHandler(async (req, res) => {
    const doc = await leaveService.request(actor(req), req.body as CreateLeaveRequestInput, req);
    created(res, doc);
  }),

  listRequests: asyncHandler(async (req, res) => {
    const query = req.query as unknown as LeaveListQuery;
    const { items, total } = await leaveService.list(actor(req), query);
    ok(res, items, {
      total,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.ceil(total / query.pageSize),
    });
  }),

  getRequest: asyncHandler(async (req, res) => {
    ok(res, await leaveService.getById(actor(req), param(req, 'id')));
  }),

  reviewRequest: asyncHandler(async (req, res) => {
    ok(
      res,
      await leaveService.review(actor(req), param(req, 'id'), req.body as ReviewLeaveInput, req),
    );
  }),

  cancelRequest: asyncHandler(async (req, res) => {
    ok(res, await leaveService.cancel(actor(req), param(req, 'id'), req));
  }),

  getBalance: asyncHandler(async (req, res) => {
    const { employeeId, year } = req.query as unknown as BalanceQuery;
    ok(res, await leaveService.balance(actor(req), employeeId, year));
  }),

  setBalance: asyncHandler(async (req, res) => {
    ok(res, await leaveService.setEntitlement(req.body as AdjustBalanceInput, actor(req), req));
  }),

  getCalendar: asyncHandler(async (req, res) => {
    const query = req.query as unknown as CalendarQuery;
    ok(res, await leaveService.calendar(actor(req), query));
  }),
};
