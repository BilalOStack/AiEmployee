import type { BaseDocument, ISODateString } from './common.js';

export const ATTENDANCE_STATUSES = [
  'present',
  'late',
  'absent',
  'half_day',
  'on_leave',
  'holiday',
  'weekend',
] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

/**
 * Firestore `attendance` document.
 * Doc id convention: `${employeeId}_${date}` (date = YYYY-MM-DD) so a day
 * can be upserted idempotently and read without a query.
 */
export interface AttendanceDoc extends BaseDocument {
  employeeId: string;
  /** Denormalized for report rendering. */
  employeeName: string;
  departmentId: string | null;
  /** Calendar day in company timezone, format YYYY-MM-DD. */
  date: string;
  checkInAt: ISODateString | null;
  checkOutAt: ISODateString | null;
  status: AttendanceStatus;
  /** Total worked minutes between check-in and check-out. */
  workedMinutes: number;
  /** Minutes beyond the standard workday. */
  overtimeMinutes: number;
  /** Minutes the check-in exceeded the configured day start. */
  lateMinutes: number;
  notes: string | null;
  /** Set when HR manually adjusts a record. */
  adjustedBy: string | null;
  adjustmentReason: string | null;
}

export interface AttendanceSummary {
  employeeId: string;
  /** YYYY-MM */
  month: string;
  presentDays: number;
  lateDays: number;
  absentDays: number;
  halfDays: number;
  leaveDays: number;
  totalWorkedMinutes: number;
  totalOvertimeMinutes: number;
  /** present / workingDays as 0..100 */
  attendanceRate: number;
  workingDays: number;
}
