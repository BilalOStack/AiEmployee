/**
 * Attendance business logic: check-in/out, scoped listing, monthly reporting
 * and manual HR adjustments. All Firestore access goes through the
 * repositories; all date math lives in attendance.logic.ts.
 */
import type { Request } from 'express';
import {
  PERMISSIONS,
  roleHasPermission,
  type AccessTokenPayload,
  type AdjustAttendanceInput,
  type AttendanceDoc,
  type AttendanceListQuery,
  type AttendanceStatus,
  type AttendanceSummary,
  type CheckInInput,
  type CheckOutInput,
  type EmployeeDoc,
  type MonthlyReportQuery,
} from '@worksphere/shared';
import { env } from '../../config/env.js';
import { BadRequestError, ConflictError, ForbiddenError } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { recordAudit } from '../../services/audit.service.js';
import { notify } from '../../services/notification.service.js';
import {
  attendanceRatePct,
  computeLateMinutes,
  computeWorkSummary,
  deriveOnCheckIn,
  todayInTz,
  weekdaysInMonth,
} from './attendance.logic.js';
import { AttendanceRepository, attendanceRepo } from './attendance.repository.js';
import { employeeLookupRepo } from './lookup.repository.js';

type Actor = AccessTokenPayload;

function fullName(employee: EmployeeDoc): string {
  return `${employee.firstName} ${employee.lastName}`.trim();
}

/** Employee profile for the actor: by token employeeId, falling back to userId link. */
async function findEmployeeProfile(actor: Actor): Promise<EmployeeDoc | null> {
  if (actor.employeeId) {
    const byId = await employeeLookupRepo.findById(actor.employeeId);
    if (byId) return byId;
  }
  return employeeLookupRepo.findByUserId(actor.sub);
}

async function requireEmployeeProfile(actor: Actor): Promise<EmployeeDoc> {
  const employee = await findEmployeeProfile(actor);
  if (!employee) throw new BadRequestError('No employee profile linked to your account');
  return employee;
}

/**
 * Employee ids a team leader may see: direct reports (managerId == leader's
 * user id) plus the leader's own profile (covered by read:self anyway).
 */
async function teamEmployeeIds(actor: Actor): Promise<string[]> {
  const team = await employeeLookupRepo.findByManagerId(actor.sub);
  const ids = team.map((e) => e.id);
  const self = await findEmployeeProfile(actor);
  if (self && !ids.includes(self.id)) ids.push(self.id);
  return ids;
}

export async function checkIn(actor: Actor, input: CheckInInput, req?: Request): Promise<AttendanceDoc> {
  const employee = await requireEmployeeProfile(actor);
  const date = todayInTz(env.COMPANY_TIMEZONE);
  const existing = await attendanceRepo.findForDay(employee.id, date);

  if (existing?.status === 'on_leave') {
    throw new ConflictError('You are on approved leave today');
  }
  if (existing?.checkInAt) {
    throw new ConflictError('You have already checked in today');
  }

  const checkInAt = new Date().toISOString();
  const lateMinutes = computeLateMinutes(
    checkInAt,
    date,
    env.WORKDAY_START,
    env.LATE_GRACE_MINUTES,
    env.COMPANY_TIMEZONE,
  );
  const status = deriveOnCheckIn(lateMinutes);

  const doc = existing
    ? await attendanceRepo.update(existing.id, {
        checkInAt,
        status,
        lateMinutes,
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
      })
    : await attendanceRepo.create(
        {
          employeeId: employee.id,
          employeeName: fullName(employee),
          departmentId: employee.departmentId,
          date,
          checkInAt,
          checkOutAt: null,
          status,
          workedMinutes: 0,
          overtimeMinutes: 0,
          lateMinutes,
          notes: input.notes ?? null,
          adjustedBy: null,
          adjustmentReason: null,
        },
        AttendanceRepository.dayDocId(employee.id, date),
      );

  await recordAudit({
    action: 'attendance.check_in',
    actorId: actor.sub,
    actorName: fullName(employee),
    actorRole: actor.role,
    targetType: 'attendance',
    targetId: doc.id,
    description: `Checked in on ${date}${lateMinutes > 0 ? ` (${lateMinutes} min late)` : ''}`,
    metadata: { date, lateMinutes, status },
    req,
  });

  return doc;
}

export async function checkOut(actor: Actor, input: CheckOutInput, req?: Request): Promise<AttendanceDoc> {
  const employee = await requireEmployeeProfile(actor);
  const date = todayInTz(env.COMPANY_TIMEZONE);
  const existing = await attendanceRepo.findForDay(employee.id, date);

  if (!existing || !existing.checkInAt) {
    throw new ConflictError('You have not checked in today');
  }
  if (existing.checkOutAt) {
    throw new ConflictError('You have already checked out today');
  }

  const checkOutAt = new Date().toISOString();
  const { workedMinutes, overtimeMinutes } = computeWorkSummary(
    existing.checkInAt,
    checkOutAt,
    env.STANDARD_WORKDAY_MINUTES,
  );

  const doc = await attendanceRepo.update(existing.id, {
    checkOutAt,
    workedMinutes,
    overtimeMinutes,
    ...(input.notes !== undefined ? { notes: input.notes } : {}),
  });

  await recordAudit({
    action: 'attendance.check_out',
    actorId: actor.sub,
    actorName: fullName(employee),
    actorRole: actor.role,
    targetType: 'attendance',
    targetId: doc.id,
    description: `Checked out on ${date} (${workedMinutes} min worked)`,
    metadata: { date, workedMinutes, overtimeMinutes },
    req,
  });

  return doc;
}

/** Today's attendance doc for the actor, or null (also null when no profile is linked). */
export async function today(actor: Actor): Promise<AttendanceDoc | null> {
  const employee = await findEmployeeProfile(actor);
  if (!employee) return null;
  return attendanceRepo.findForDay(employee.id, todayInTz(env.COMPANY_TIMEZONE));
}

/**
 * Scoped listing. read:all sees everything; read:team is narrowed to the
 * leader's direct reports (+ self); read:self is pinned to the own profile.
 */
export async function list(
  actor: Actor,
  query: AttendanceListQuery,
): Promise<{ items: AttendanceDoc[]; total: number }> {
  if (roleHasPermission(actor.role, PERMISSIONS.ATTENDANCE_READ_ALL)) {
    return attendanceRepo.list(query);
  }

  if (roleHasPermission(actor.role, PERMISSIONS.ATTENDANCE_READ_TEAM)) {
    const allowedIds = await teamEmployeeIds(actor);
    if (query.employeeId) {
      if (!allowedIds.includes(query.employeeId)) {
        throw new ForbiddenError('That employee is not in your team');
      }
      return attendanceRepo.list(query);
    }
    if (allowedIds.length === 0) return { items: [], total: 0 };
    return attendanceRepo.list(query, { employeeIds: allowedIds });
  }

  const employee = await requireEmployeeProfile(actor);
  if (query.employeeId && query.employeeId !== employee.id) {
    throw new ForbiddenError('You may only view your own attendance');
  }
  return attendanceRepo.list({ ...query, employeeId: employee.id });
}

/** Monthly per-employee aggregation. HR sees all; team leads only their team. */
export async function report(actor: Actor, query: MonthlyReportQuery): Promise<AttendanceSummary[]> {
  let allowed: Set<string> | null = null;
  if (!roleHasPermission(actor.role, PERMISSIONS.ATTENDANCE_REPORT)) {
    allowed = new Set(await teamEmployeeIds(actor));
    if (query.employeeId && !allowed.has(query.employeeId)) {
      throw new ForbiddenError('That employee is not in your team');
    }
  }

  const docs = await attendanceRepo.listForMonth(query.month, {
    employeeId: query.employeeId,
    departmentId: query.departmentId,
  });
  const visible = allowed ? docs.filter((d) => allowed.has(d.employeeId)) : docs;

  const workingDays = weekdaysInMonth(query.month, env.COMPANY_TIMEZONE);
  const byEmployee = new Map<string, AttendanceSummary>();

  for (const doc of visible) {
    let summary = byEmployee.get(doc.employeeId);
    if (!summary) {
      summary = {
        employeeId: doc.employeeId,
        month: query.month,
        presentDays: 0,
        lateDays: 0,
        absentDays: 0,
        halfDays: 0,
        leaveDays: 0,
        totalWorkedMinutes: 0,
        totalOvertimeMinutes: 0,
        attendanceRate: 0,
        workingDays,
      };
      byEmployee.set(doc.employeeId, summary);
    }
    switch (doc.status) {
      case 'present':
        summary.presentDays += 1;
        break;
      case 'late':
        summary.lateDays += 1;
        break;
      case 'absent':
        summary.absentDays += 1;
        break;
      case 'half_day':
        summary.halfDays += 1;
        break;
      case 'on_leave':
        summary.leaveDays += 1;
        break;
      default:
        // holiday / weekend docs don't affect the counters
        break;
    }
    summary.totalWorkedMinutes += doc.workedMinutes;
    summary.totalOvertimeMinutes += doc.overtimeMinutes;
  }

  return [...byEmployee.values()].map((s) => ({
    ...s,
    attendanceRate: attendanceRatePct(s.presentDays, s.lateDays, s.halfDays, workingDays),
  }));
}

/** Manual HR upsert of a day record; recomputes derived numbers, audits and notifies. */
export async function adjust(
  actor: Actor,
  input: AdjustAttendanceInput,
  req?: Request,
): Promise<AttendanceDoc> {
  const employee = await employeeLookupRepo.findByIdOrThrow(input.employeeId, 'Employee');
  const existing = await attendanceRepo.findForDay(input.employeeId, input.date);

  // undefined = "leave as is"; null = "clear the value" (Zod allows both).
  const checkInAt = input.checkInAt !== undefined ? input.checkInAt : (existing?.checkInAt ?? null);
  const checkOutAt = input.checkOutAt !== undefined ? input.checkOutAt : (existing?.checkOutAt ?? null);

  const lateMinutes = checkInAt
    ? computeLateMinutes(checkInAt, input.date, env.WORKDAY_START, env.LATE_GRACE_MINUTES, env.COMPANY_TIMEZONE)
    : 0;
  const { workedMinutes, overtimeMinutes } =
    checkInAt && checkOutAt
      ? computeWorkSummary(checkInAt, checkOutAt, env.STANDARD_WORKDAY_MINUTES)
      : { workedMinutes: 0, overtimeMinutes: 0 };

  const status: AttendanceStatus =
    input.status ?? existing?.status ?? (checkInAt ? deriveOnCheckIn(lateMinutes) : 'absent');

  const fields = {
    checkInAt,
    checkOutAt,
    status,
    lateMinutes,
    workedMinutes,
    overtimeMinutes,
    adjustedBy: actor.sub,
    adjustmentReason: input.adjustmentReason,
  };

  const doc = existing
    ? await attendanceRepo.update(existing.id, fields)
    : await attendanceRepo.create(
        {
          employeeId: employee.id,
          employeeName: fullName(employee),
          departmentId: employee.departmentId,
          date: input.date,
          notes: null,
          ...fields,
        },
        AttendanceRepository.dayDocId(employee.id, input.date),
      );

  await recordAudit({
    action: 'attendance.adjusted',
    severity: 'warning',
    actorId: actor.sub,
    actorName: actor.email,
    actorRole: actor.role,
    targetType: 'attendance',
    targetId: doc.id,
    description: `Adjusted attendance of ${fullName(employee)} for ${input.date}: ${input.adjustmentReason}`,
    metadata: { date: input.date, employeeId: employee.id, status, reason: input.adjustmentReason },
    req,
  });

  if (employee.userId) {
    try {
      await notify({
        userId: employee.userId,
        type: 'system',
        title: 'Attendance adjusted',
        body: `Your attendance record for ${input.date} was adjusted by HR: ${input.adjustmentReason}`,
        link: '/attendance',
      });
    } catch (err) {
      logger.error('Attendance adjustment notification failed', {
        employeeId: employee.id,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return doc;
}
