import type { Request } from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import {
  COLLECTIONS,
  PERMISSIONS,
  ROLES,
  roleHasPermission,
  type AccessTokenPayload,
  type AdjustBalanceInput,
  type CalendarQuery,
  type CreateLeaveRequestInput,
  type EmployeeDoc,
  type LeaveBalanceDoc,
  type LeaveListQuery,
  type LeaveRequestDoc,
  type ReviewLeaveInput,
  type TeamCalendarEntry,
} from '@worksphere/shared';
import { env } from '../../config/env.js';
import { firestore } from '../../config/firebase.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../lib/errors.js';
import { recordAudit } from '../../services/audit.service.js';
import { emailLayout, sendEmail } from '../../services/email.service.js';
import { notify, notifyMany } from '../../services/notification.service.js';
import {
  businessDaysBetween,
  currentYearInTz,
  eachBusinessDay,
  yearOfYmd,
} from './leave.logic.js';
import { leaveBalanceRepo, leaveRequestRepo } from './leave.repository.js';
import { employeeLookupRepo, userLookupRepo } from './lookup.repository.js';

type Actor = AccessTokenPayload;

/** Firestore batches cap at 500 writes; stay comfortably below. */
const BATCH_CHUNK = 450;

/** The actor's own employee profile, or null when none is linked yet. */
async function findOwnEmployee(actor: Actor): Promise<EmployeeDoc | null> {
  if (actor.employeeId) {
    const byId = await employeeLookupRepo.findById(actor.employeeId);
    if (byId) return byId;
  }
  return employeeLookupRepo.findByUserId(actor.sub);
}

async function resolveOwnEmployee(actor: Actor): Promise<EmployeeDoc> {
  const employee = await findOwnEmployee(actor);
  if (!employee) throw new NotFoundError('Employee profile');
  return employee;
}

async function resolveActorName(actor: Actor): Promise<string> {
  const user = await userLookupRepo.findById(actor.sub);
  return user?.displayName ?? actor.email;
}

function fullName(employee: EmployeeDoc): string {
  return `${employee.firstName} ${employee.lastName}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Upsert one attendance doc per business day of an approved leave so reports
 * render `on_leave` without a join. Deterministic ids (`${employeeId}_${date}`)
 * with merge keep the operation idempotent.
 */
async function markAttendanceOnLeave(doc: LeaveRequestDoc): Promise<void> {
  const days = eachBusinessDay(doc.startDate, doc.endDate);
  if (days.length === 0) return;

  const collection = firestore.collection(COLLECTIONS.ATTENDANCE);
  const now = FieldValue.serverTimestamp();
  for (let i = 0; i < days.length; i += BATCH_CHUNK) {
    const batch = firestore.batch();
    for (const date of days.slice(i, i + BATCH_CHUNK)) {
      batch.set(
        collection.doc(`${doc.employeeId}_${date}`),
        {
          employeeId: doc.employeeId,
          employeeName: doc.employeeName,
          departmentId: doc.departmentId,
          date,
          checkInAt: null,
          checkOutAt: null,
          status: 'on_leave',
          workedMinutes: 0,
          overtimeMinutes: 0,
          lateMinutes: 0,
          notes: `On ${doc.type} leave`,
          adjustedBy: null,
          adjustmentReason: null,
          createdAt: now,
          updatedAt: now,
        },
        { merge: true },
      );
    }
    await batch.commit();
  }
}

export const leaveService = {
  /** POST /leave/requests — create a pending request and lock the days as `pending`. */
  async request(
    actor: Actor,
    input: CreateLeaveRequestInput,
    req?: Request,
  ): Promise<LeaveRequestDoc> {
    const employee = await resolveOwnEmployee(actor);

    const days = businessDaysBetween(input.startDate, input.endDate);
    if (days === 0) {
      throw new BadRequestError('The selected range contains no business days');
    }

    const overlapping = await leaveRequestRepo.findOverlapping(
      employee.id,
      input.startDate,
      input.endDate,
    );
    if (overlapping.some((r) => r.status === 'pending' || r.status === 'approved')) {
      throw new ConflictError('Overlapping leave request exists');
    }

    const year = yearOfYmd(input.startDate);
    if (input.type !== 'unpaid') {
      const balance = await leaveBalanceRepo.getOrCreate(employee.id, year);
      const bucket = balance.balances[input.type];
      if (bucket.entitled - bucket.used - bucket.pending < days) {
        throw new BadRequestError('Insufficient leave balance');
      }
    }

    const employeeName = fullName(employee);
    const doc = await leaveRequestRepo.create({
      employeeId: employee.id,
      employeeName,
      departmentId: employee.departmentId,
      type: input.type,
      startDate: input.startDate,
      endDate: input.endDate,
      days,
      reason: input.reason,
      status: 'pending',
      reviewedBy: null,
      reviewedByName: null,
      reviewedAt: null,
      reviewNote: null,
    });

    await leaveBalanceRepo.applyDelta(employee.id, year, input.type, { pendingDelta: days });

    // Approvers: the employee's manager (a users/{id}) plus every HR manager.
    const hrManagers = await userLookupRepo.findByRole(ROLES.HR_MANAGER);
    const approverIds = new Set<string>(hrManagers.map((u) => u.id));
    if (employee.managerId) approverIds.add(employee.managerId);
    approverIds.delete(actor.sub); // never self-notify the requester
    if (approverIds.size > 0) {
      await notifyMany([...approverIds], {
        type: 'leave_requested',
        title: 'New leave request',
        body: `${employeeName} requested ${days} business day(s) of ${input.type} leave (${input.startDate} to ${input.endDate}).`,
        link: '/leave',
      });
    }

    if (employee.managerId) {
      const manager = await userLookupRepo.findById(employee.managerId);
      if (manager) {
        await sendEmail({
          to: manager.email,
          subject: `Leave request from ${employeeName}`,
          html: emailLayout(
            'New leave request',
            `<p><strong>${escapeHtml(employeeName)}</strong> requested <strong>${days} business day(s)</strong> of ${input.type} leave from <strong>${input.startDate}</strong> to <strong>${input.endDate}</strong>.</p>` +
              `<p>Reason: ${escapeHtml(input.reason)}</p>`,
            `${env.CLIENT_ORIGIN}/leave`,
            'Review request',
          ),
        });
      }
    }

    await recordAudit({
      action: 'leave.requested',
      actorId: actor.sub,
      actorName: employeeName,
      actorRole: actor.role,
      targetType: 'leaveRequest',
      targetId: doc.id,
      description: `${employeeName} requested ${days} day(s) of ${input.type} leave (${input.startDate} to ${input.endDate})`,
      metadata: { type: input.type, startDate: input.startDate, endDate: input.endDate, days },
      req,
    });

    return doc;
  },

  /** GET /leave/requests — visibility narrows by role: all / own team / self. */
  async list(
    actor: Actor,
    query: LeaveListQuery,
  ): Promise<{ items: LeaveRequestDoc[]; total: number }> {
    if (roleHasPermission(actor.role, PERMISSIONS.LEAVE_READ_ALL)) {
      return leaveRequestRepo.list(query);
    }

    if (roleHasPermission(actor.role, PERMISSIONS.LEAVE_READ_TEAM)) {
      const team = await employeeLookupRepo.findByManagerId(actor.sub);
      const allowed = new Set(team.map((e) => e.id));
      const own = await findOwnEmployee(actor);
      if (own) allowed.add(own.id); // team leaders also see their own requests
      if (query.employeeId && !allowed.has(query.employeeId)) {
        throw new ForbiddenError();
      }
      if (allowed.size === 0) return { items: [], total: 0 };
      return leaveRequestRepo.list(query, { employeeIds: [...allowed] });
    }

    const own = await findOwnEmployee(actor);
    if (!own) return { items: [], total: 0 };
    if (query.employeeId && query.employeeId !== own.id) {
      throw new ForbiddenError();
    }
    return leaveRequestRepo.list({ ...query, employeeId: own.id });
  },

  /** GET /leave/requests/:id — owner, leave:read:all, or the target's manager with leave:read:team. */
  async getById(actor: Actor, id: string): Promise<LeaveRequestDoc> {
    const doc = await leaveRequestRepo.findByIdOrThrow(id, 'Leave request');

    if (roleHasPermission(actor.role, PERMISSIONS.LEAVE_READ_ALL)) return doc;
    if (actor.employeeId !== null && actor.employeeId === doc.employeeId) return doc;

    if (roleHasPermission(actor.role, PERMISSIONS.LEAVE_READ_TEAM)) {
      const target = await employeeLookupRepo.findById(doc.employeeId);
      if (target?.managerId === actor.sub) return doc;
    }

    // Owner fallback when the token carries no employeeId yet.
    const own = await findOwnEmployee(actor);
    if (own?.id === doc.employeeId) return doc;

    throw new ForbiddenError();
  },

  /** POST /leave/requests/:id/review — approve (pending -> used + attendance) or reject (release). */
  async review(
    actor: Actor,
    id: string,
    input: ReviewLeaveInput,
    req?: Request,
  ): Promise<LeaveRequestDoc> {
    const doc = await leaveRequestRepo.findByIdOrThrow(id, 'Leave request');
    if (doc.status !== 'pending') {
      throw new ConflictError('Leave request has already been decided');
    }

    const employee = await employeeLookupRepo.findByIdOrThrow(doc.employeeId, 'Employee');

    const canApproveAll = roleHasPermission(actor.role, PERMISSIONS.LEAVE_APPROVE_ALL);
    const canApproveTeam =
      roleHasPermission(actor.role, PERMISSIONS.LEAVE_APPROVE_TEAM) &&
      employee.managerId === actor.sub;
    if (!canApproveAll && !canApproveTeam) {
      throw new ForbiddenError();
    }
    if (
      employee.userId === actor.sub ||
      (actor.employeeId !== null && actor.employeeId === doc.employeeId)
    ) {
      throw new ForbiddenError('You cannot review your own leave request');
    }

    const approved = input.decision === 'approved';
    const year = yearOfYmd(doc.startDate);
    if (approved) {
      await leaveBalanceRepo.applyDelta(doc.employeeId, year, doc.type, {
        pendingDelta: -doc.days,
        usedDelta: doc.days,
      });
      await markAttendanceOnLeave(doc);
    } else {
      await leaveBalanceRepo.applyDelta(doc.employeeId, year, doc.type, {
        pendingDelta: -doc.days,
      });
    }

    const reviewedByName = await resolveActorName(actor);
    const updated = await leaveRequestRepo.update(doc.id, {
      status: input.decision,
      reviewedBy: actor.sub,
      reviewedByName,
      reviewedAt: new Date().toISOString(),
      reviewNote: input.note ?? null,
    });

    const title = approved ? 'Leave request approved' : 'Leave request rejected';
    const body =
      `Your ${doc.type} leave (${doc.startDate} to ${doc.endDate}, ${doc.days} day(s)) ` +
      `was ${input.decision} by ${reviewedByName}.${input.note ? ` Note: ${input.note}` : ''}`;

    if (employee.userId) {
      await notify({
        userId: employee.userId,
        type: approved ? 'leave_approved' : 'leave_rejected',
        title,
        body,
        link: '/leave',
      });
    }
    await sendEmail({
      to: employee.email,
      subject: title,
      html: emailLayout(
        title,
        `<p>Your <strong>${doc.type}</strong> leave from <strong>${doc.startDate}</strong> to <strong>${doc.endDate}</strong> (${doc.days} business day(s)) was <strong>${input.decision}</strong> by ${escapeHtml(reviewedByName)}.</p>` +
          (input.note ? `<p>Note: ${escapeHtml(input.note)}</p>` : ''),
        `${env.CLIENT_ORIGIN}/leave`,
        'View leave',
      ),
    });

    await recordAudit({
      action: approved ? 'leave.approved' : 'leave.rejected',
      actorId: actor.sub,
      actorName: reviewedByName,
      actorRole: actor.role,
      targetType: 'leaveRequest',
      targetId: doc.id,
      description: `${reviewedByName} ${input.decision} ${doc.type} leave for ${doc.employeeName} (${doc.startDate} to ${doc.endDate})`,
      metadata: { decision: input.decision, days: doc.days, note: input.note ?? null },
      req,
    });

    return updated;
  },

  /** POST /leave/requests/:id/cancel — owner only, while still pending. */
  async cancel(actor: Actor, id: string, req?: Request): Promise<LeaveRequestDoc> {
    const doc = await leaveRequestRepo.findByIdOrThrow(id, 'Leave request');
    const own = await resolveOwnEmployee(actor);
    if (doc.employeeId !== own.id) {
      throw new ForbiddenError('Only the requester can cancel a leave request');
    }
    if (doc.status !== 'pending') {
      throw new ConflictError('Only pending leave requests can be cancelled');
    }

    await leaveBalanceRepo.applyDelta(doc.employeeId, yearOfYmd(doc.startDate), doc.type, {
      pendingDelta: -doc.days,
    });
    const updated = await leaveRequestRepo.update(doc.id, { status: 'cancelled' });

    await recordAudit({
      action: 'leave.cancelled',
      actorId: actor.sub,
      actorName: doc.employeeName,
      actorRole: actor.role,
      targetType: 'leaveRequest',
      targetId: doc.id,
      description: `${doc.employeeName} cancelled ${doc.type} leave (${doc.startDate} to ${doc.endDate})`,
      metadata: { days: doc.days },
      req,
    });

    return updated;
  },

  /** GET /leave/balance — self by default; `employeeId` requires team/all read scope. */
  async balance(actor: Actor, employeeId?: string, year?: number): Promise<LeaveBalanceDoc> {
    const targetYear = year ?? currentYearInTz(env.COMPANY_TIMEZONE);

    if (!employeeId) {
      const own = await resolveOwnEmployee(actor);
      return leaveBalanceRepo.getOrCreate(own.id, targetYear);
    }

    const own = await findOwnEmployee(actor);
    if (own?.id === employeeId) {
      return leaveBalanceRepo.getOrCreate(employeeId, targetYear);
    }
    if (roleHasPermission(actor.role, PERMISSIONS.LEAVE_READ_ALL)) {
      await employeeLookupRepo.findByIdOrThrow(employeeId, 'Employee');
      return leaveBalanceRepo.getOrCreate(employeeId, targetYear);
    }
    if (roleHasPermission(actor.role, PERMISSIONS.LEAVE_READ_TEAM)) {
      const target = await employeeLookupRepo.findByIdOrThrow(employeeId, 'Employee');
      if (target.managerId === actor.sub) {
        return leaveBalanceRepo.getOrCreate(employeeId, targetYear);
      }
    }
    throw new ForbiddenError();
  },

  /** PUT /leave/balance — HR sets the entitled days for one leave type. */
  async setEntitlement(
    input: AdjustBalanceInput,
    actor: Actor,
    req?: Request,
  ): Promise<LeaveBalanceDoc> {
    const employee = await employeeLookupRepo.findByIdOrThrow(input.employeeId, 'Employee');
    const updated = await leaveBalanceRepo.applyDelta(input.employeeId, input.year, input.type, {
      entitledSet: input.entitled,
    });

    await recordAudit({
      action: 'leave.balance_adjusted',
      actorId: actor.sub,
      actorName: await resolveActorName(actor),
      actorRole: actor.role,
      targetType: 'leaveBalance',
      targetId: updated.id,
      description: `Set ${input.type} entitlement to ${input.entitled} day(s) for ${fullName(employee)} (${input.year})`,
      metadata: { employeeId: input.employeeId, year: input.year, type: input.type, entitled: input.entitled },
      req,
    });

    return updated;
  },

  /** GET /leave/calendar — approved + pending entries of the visible scope for a month. */
  async calendar(actor: Actor, query: CalendarQuery): Promise<TeamCalendarEntry[]> {
    let docs = await leaveRequestRepo.listApprovedOrPendingInMonth(
      query.month,
      query.departmentId,
    );

    if (!roleHasPermission(actor.role, PERMISSIONS.LEAVE_READ_ALL)) {
      // Team scope: restrict to the leader's direct reports.
      const team = await employeeLookupRepo.findByManagerId(actor.sub);
      const allowed = new Set(team.map((e) => e.id));
      docs = docs.filter((doc) => allowed.has(doc.employeeId));
    }

    return docs.map((doc) => ({
      leaveId: doc.id,
      employeeId: doc.employeeId,
      employeeName: doc.employeeName,
      type: doc.type,
      startDate: doc.startDate,
      endDate: doc.endDate,
      status: doc.status,
    }));
  },
};
