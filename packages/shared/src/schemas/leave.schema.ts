import { z } from 'zod';
import { LEAVE_STATUSES, LEAVE_TYPES } from '../types/leave.js';

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');

export const createLeaveRequestSchema = z
  .object({
    type: z.enum(LEAVE_TYPES),
    startDate: ymd,
    endDate: ymd,
    reason: z.string().min(5, 'Please provide a brief reason').max(500),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: 'End date must be on or after start date',
    path: ['endDate'],
  });
export type CreateLeaveRequestInput = z.infer<typeof createLeaveRequestSchema>;

export const reviewLeaveSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  note: z.string().max(500).optional(),
});
export type ReviewLeaveInput = z.infer<typeof reviewLeaveSchema>;

export const leaveListQuerySchema = z.object({
  employeeId: z.string().optional(),
  departmentId: z.string().optional(),
  status: z.enum(LEAVE_STATUSES).optional(),
  type: z.enum(LEAVE_TYPES).optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type LeaveListQuery = z.infer<typeof leaveListQuerySchema>;

export const adjustBalanceSchema = z.object({
  employeeId: z.string().min(1),
  year: z.number().int().min(2000).max(2100),
  type: z.enum(LEAVE_TYPES),
  entitled: z.number().min(0).max(365),
});
export type AdjustBalanceInput = z.infer<typeof adjustBalanceSchema>;

export const calendarQuerySchema = z.object({
  /** YYYY-MM */
  month: z.string().regex(/^\d{4}-\d{2}$/, 'Use YYYY-MM'),
  departmentId: z.string().optional(),
});
export type CalendarQuery = z.infer<typeof calendarQuerySchema>;
