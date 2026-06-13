import { Router } from 'express';
import { z } from 'zod';
import {
  PERMISSIONS,
  adjustBalanceSchema,
  calendarQuerySchema,
  createLeaveRequestSchema,
  leaveListQuerySchema,
  reviewLeaveSchema,
} from '@worksphere/shared';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { leaveController } from './leave.controller.js';

/** GET /leave/balance — `{ employeeId?, year? }` per docs/API.md (no shared schema exists). */
const balanceQuerySchema = z.object({
  employeeId: z.string().min(1).optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
});

const router = Router();

router.use(authenticate);

router.post(
  '/requests',
  authorize(PERMISSIONS.LEAVE_REQUEST_SELF),
  validate(createLeaveRequestSchema, 'body'),
  leaveController.createRequest,
);

router.get(
  '/requests',
  authorize(PERMISSIONS.LEAVE_READ_SELF, PERMISSIONS.LEAVE_READ_TEAM, PERMISSIONS.LEAVE_READ_ALL),
  validate(leaveListQuerySchema, 'query'),
  leaveController.listRequests,
);

router.get(
  '/requests/:id',
  authorize(PERMISSIONS.LEAVE_READ_SELF, PERMISSIONS.LEAVE_READ_TEAM, PERMISSIONS.LEAVE_READ_ALL),
  leaveController.getRequest,
);

router.post(
  '/requests/:id/review',
  authorize(PERMISSIONS.LEAVE_APPROVE_TEAM, PERMISSIONS.LEAVE_APPROVE_ALL),
  validate(reviewLeaveSchema, 'body'),
  leaveController.reviewRequest,
);

router.post(
  '/requests/:id/cancel',
  authorize(PERMISSIONS.LEAVE_REQUEST_SELF),
  leaveController.cancelRequest,
);

router.get(
  '/balance',
  authorize(PERMISSIONS.LEAVE_READ_SELF, PERMISSIONS.LEAVE_READ_TEAM, PERMISSIONS.LEAVE_READ_ALL),
  validate(balanceQuerySchema, 'query'),
  leaveController.getBalance,
);

router.put(
  '/balance',
  authorize(PERMISSIONS.LEAVE_BALANCE_MANAGE),
  validate(adjustBalanceSchema, 'body'),
  leaveController.setBalance,
);

router.get(
  '/calendar',
  authorize(PERMISSIONS.LEAVE_READ_TEAM, PERMISSIONS.LEAVE_READ_ALL),
  validate(calendarQuerySchema, 'query'),
  leaveController.getCalendar,
);

export const leaveRouter = router;
