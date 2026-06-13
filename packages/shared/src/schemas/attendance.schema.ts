import { z } from 'zod';
import { ATTENDANCE_STATUSES } from '../types/attendance.js';

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');
const ym = z.string().regex(/^\d{4}-\d{2}$/, 'Use YYYY-MM');

export const checkInSchema = z.object({
  notes: z.string().max(300).optional(),
});
export type CheckInInput = z.infer<typeof checkInSchema>;

export const checkOutSchema = z.object({
  notes: z.string().max(300).optional(),
});
export type CheckOutInput = z.infer<typeof checkOutSchema>;

export const attendanceListQuerySchema = z.object({
  employeeId: z.string().optional(),
  departmentId: z.string().optional(),
  status: z.enum(ATTENDANCE_STATUSES).optional(),
  from: ymd.optional(),
  to: ymd.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type AttendanceListQuery = z.infer<typeof attendanceListQuerySchema>;

export const monthlyReportQuerySchema = z.object({
  month: ym,
  departmentId: z.string().optional(),
  employeeId: z.string().optional(),
});
export type MonthlyReportQuery = z.infer<typeof monthlyReportQuerySchema>;

export const adjustAttendanceSchema = z.object({
  date: ymd,
  employeeId: z.string().min(1),
  checkInAt: z.string().datetime({ offset: true }).nullable().optional(),
  checkOutAt: z.string().datetime({ offset: true }).nullable().optional(),
  status: z.enum(ATTENDANCE_STATUSES).optional(),
  adjustmentReason: z.string().min(3, 'A reason is required for manual adjustments').max(300),
});
export type AdjustAttendanceInput = z.infer<typeof adjustAttendanceSchema>;
