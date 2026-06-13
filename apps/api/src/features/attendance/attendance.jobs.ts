/**
 * Scheduled attendance jobs (invoked by the cron scheduler):
 *  - runAttendanceReminderJob: nudge active employees who have not checked in.
 *  - runMissedCheckoutJob: nudge employees who checked in but never out.
 * Per-recipient failures are isolated via Promise.allSettled so one bad
 * token/user never aborts the batch.
 */
import { env } from '../../config/env.js';
import { logger } from '../../lib/logger.js';
import { recordSystemAudit } from '../../services/audit.service.js';
import { notify } from '../../services/notification.service.js';
import { isWeekend, todayInTz } from './attendance.logic.js';
import { attendanceRepo } from './attendance.repository.js';
import { employeeLookupRepo } from './lookup.repository.js';

/**
 * Remind every active employee with a linked user account who has no
 * attendance document for today. Skips weekends entirely.
 */
export async function runAttendanceReminderJob(): Promise<{ date: string; notified: number }> {
  const date = todayInTz(env.COMPANY_TIMEZONE);
  if (isWeekend(date, env.COMPANY_TIMEZONE)) {
    logger.info('Attendance reminder job skipped (weekend)', { date });
    return { date, notified: 0 };
  }

  const [activeEmployees, todayDocs] = await Promise.all([
    employeeLookupRepo.findActive(),
    attendanceRepo.listForDate(date),
  ]);
  const hasDocToday = new Set(todayDocs.map((d) => d.employeeId));

  // flatMap narrows userId to string while filtering.
  const pending = activeEmployees.flatMap((e) =>
    e.userId !== null && !hasDocToday.has(e.id) ? [{ employeeId: e.id, userId: e.userId }] : [],
  );

  const results = await Promise.allSettled(
    pending.map((recipient) =>
      notify({
        userId: recipient.userId,
        type: 'attendance_reminder',
        title: 'Check-in reminder',
        body: `You have not checked in yet today (${date}). Don't forget to record your attendance.`,
        link: '/attendance',
      }),
    ),
  );
  const notified = results.filter((r) => r.status === 'fulfilled').length;

  await recordSystemAudit(
    'notification.broadcast',
    `Attendance reminder job: notified ${notified}/${pending.length} employees without a check-in on ${date}`,
    { job: 'attendance-reminder', date, candidates: pending.length, notified },
  );
  logger.info('Attendance reminder job finished', { date, candidates: pending.length, notified });

  return { date, notified };
}

/**
 * Notify everyone who checked in today but has no check-out yet (typically
 * run shortly after WORKDAY_END).
 */
export async function runMissedCheckoutJob(): Promise<{ date: string; notified: number }> {
  const date = todayInTz(env.COMPANY_TIMEZONE);

  const todayDocs = await attendanceRepo.listForDate(date);
  const open = todayDocs.filter((d) => d.checkInAt !== null && d.checkOutAt === null);

  const results = await Promise.allSettled(
    open.map(async (doc) => {
      const employee = await employeeLookupRepo.findById(doc.employeeId);
      if (!employee?.userId) return false;
      await notify({
        userId: employee.userId,
        type: 'attendance_missed_checkout',
        title: 'Missed check-out',
        body: `You checked in on ${date} but have not checked out. Please record your check-out.`,
        link: '/attendance',
      });
      return true;
    }),
  );
  const notified = results.filter((r) => r.status === 'fulfilled' && r.value === true).length;

  await recordSystemAudit(
    'notification.broadcast',
    `Missed check-out job: ${open.length} open check-in(s) on ${date}, notified ${notified} employee(s)`,
    { job: 'attendance-missed-checkout', date, openCheckIns: open.length, notified },
  );
  logger.info('Missed check-out job finished', { date, openCheckIns: open.length, notified });

  return { date, notified };
}
