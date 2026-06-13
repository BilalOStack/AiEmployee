import cron from 'node-cron';
import { env, isTest } from '../config/env.js';
import { logger } from '../lib/logger.js';
import { runContractExpirationJob } from '../features/contracts/contract.jobs.js';
import { runAttendanceReminderJob, runMissedCheckoutJob } from '../features/attendance/attendance.jobs.js';

/**
 * In-process cron jobs. In a multi-instance deployment move these to
 * Cloud Scheduler / a worker dyno; the job functions are already standalone.
 */
export function startScheduler(): void {
  if (isTest) return;

  // Contract status sweep + expiration alerts — daily at 07:00.
  cron.schedule('0 7 * * *', wrap('contract-expiration', runContractExpirationJob), {
    timezone: env.COMPANY_TIMEZONE,
  });

  // Attendance check-in reminder — workdays shortly after day start.
  cron.schedule('15 9 * * 1-5', wrap('attendance-reminder', runAttendanceReminderJob), {
    timezone: env.COMPANY_TIMEZONE,
  });

  // Missed checkout sweep — workdays in the evening.
  cron.schedule('0 20 * * 1-5', wrap('missed-checkout', runMissedCheckoutJob), {
    timezone: env.COMPANY_TIMEZONE,
  });

  logger.info('Scheduler started (contract-expiration, attendance-reminder, missed-checkout)');
}

function wrap(name: string, job: () => Promise<unknown>) {
  return async () => {
    const startedAt = Date.now();
    logger.info(`Job ${name} started`);
    try {
      await job();
      logger.info(`Job ${name} finished`, { durationMs: Date.now() - startedAt });
    } catch (err) {
      logger.error(`Job ${name} failed`, {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  };
}
