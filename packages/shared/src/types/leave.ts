import type { BaseDocument, ISODateString } from './common.js';

export const LEAVE_TYPES = [
  'annual',
  'sick',
  'unpaid',
  'maternity',
  'paternity',
  'bereavement',
  'other',
] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];

export const LEAVE_STATUSES = ['pending', 'approved', 'rejected', 'cancelled'] as const;
export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

/** Firestore `leaveRequests` document. */
export interface LeaveRequestDoc extends BaseDocument {
  employeeId: string;
  employeeName: string;
  departmentId: string | null;
  type: LeaveType;
  /** Inclusive range, YYYY-MM-DD in company timezone. */
  startDate: string;
  endDate: string;
  /** Business days requested (excludes weekends/holidays). */
  days: number;
  reason: string;
  status: LeaveStatus;
  /** users/{id} of the approver who decided. */
  reviewedBy: string | null;
  reviewedByName: string | null;
  reviewedAt: ISODateString | null;
  reviewNote: string | null;
}

/**
 * Firestore `leaveBalances` document.
 * Doc id convention: `${employeeId}_${year}`.
 */
export interface LeaveBalanceDoc extends BaseDocument {
  employeeId: string;
  year: number;
  balances: Record<
    LeaveType,
    {
      entitled: number;
      used: number;
      /** Days locked by pending requests. */
      pending: number;
    }
  >;
}

export interface TeamCalendarEntry {
  leaveId: string;
  employeeId: string;
  employeeName: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  status: LeaveStatus;
}
