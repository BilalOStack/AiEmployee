/**
 * /api/v1/attendance — see docs/API.md for the contract.
 * Static paths (/today, /report, /check-in, /check-out, /adjust) are
 * registered before the bare collection route; no param routes exist here.
 */
import { Router } from 'express';
import {
  PERMISSIONS,
  adjustAttendanceSchema,
  attendanceListQuerySchema,
  checkInSchema,
  checkOutSchema,
  monthlyReportQuerySchema,
} from '@worksphere/shared';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './attendance.controller.js';

export const attendanceRouter = Router();

attendanceRouter.use(authenticate);

attendanceRouter.post(
  '/check-in',
  authorize(PERMISSIONS.ATTENDANCE_CHECK_SELF),
  validate(checkInSchema, 'body'),
  controller.checkIn,
);

attendanceRouter.post(
  '/check-out',
  authorize(PERMISSIONS.ATTENDANCE_CHECK_SELF),
  validate(checkOutSchema, 'body'),
  controller.checkOut,
);

attendanceRouter.get('/today', authorize(PERMISSIONS.ATTENDANCE_READ_SELF), controller.today);

attendanceRouter.get(
  '/report',
  authorize(PERMISSIONS.ATTENDANCE_REPORT, PERMISSIONS.ATTENDANCE_READ_TEAM),
  validate(monthlyReportQuerySchema, 'query'),
  controller.report,
);

attendanceRouter.post(
  '/adjust',
  authorize(PERMISSIONS.ATTENDANCE_ADJUST),
  validate(adjustAttendanceSchema, 'body'),
  controller.adjust,
);

attendanceRouter.get(
  '/',
  authorize(
    PERMISSIONS.ATTENDANCE_READ_SELF,
    PERMISSIONS.ATTENDANCE_READ_TEAM,
    PERMISSIONS.ATTENDANCE_READ_ALL,
  ),
  validate(attendanceListQuerySchema, 'query'),
  controller.list,
);
