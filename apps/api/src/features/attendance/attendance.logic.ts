/**
 * Pure attendance business logic — date math and status computation only.
 * No I/O, no environment access, no Firestore: everything in this module is
 * deterministic given its inputs, so it can be unit-tested in isolation.
 */
import type { AttendanceStatus } from '@worksphere/shared';

/** Today's calendar day (YYYY-MM-DD) in the given IANA timezone. en-CA formats as YYYY-MM-DD natively. */
export function todayInTz(tz: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/** Whole minutes elapsed from `aIso` to `bIso`, floored, clamped at 0. */
export function minutesBetween(aIso: string, bIso: string): number {
  const diffMs = new Date(bIso).getTime() - new Date(aIso).getTime();
  return Math.max(0, Math.floor(diffMs / 60_000));
}

/**
 * How a given instant renders as wall-clock time in `tz`, expressed as the
 * millisecond delta between that wall-clock reading (re-interpreted as UTC)
 * and the instant itself. This is effectively the UTC offset of `tz` at that
 * instant, derived purely from Intl (no timezone database dependency).
 */
function wallClockDeltaMs(instant: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);

  const get = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((p) => p.type === type)?.value ?? '0');

  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour') % 24,
    get('minute'),
    get('second'),
  );
  return asUtc - instant.getTime();
}

/**
 * Build the UTC instant for a wall-clock `dateYmd` + `hhmm` in timezone `tz`.
 *
 * Approach (the "Intl offset trick"): pretend the wall-clock reading is UTC
 * to get a provisional instant, ask Intl how `tz` renders that instant, and
 * shift the provisional instant by the observed offset. A single pass is
 * exact except inside the one skipped/repeated hour of a DST transition,
 * which is an acceptable margin for attendance lateness at HR-tool scale.
 */
export function zonedTimeToUtc(dateYmd: string, hhmm: string, tz: string): Date {
  const provisional = new Date(`${dateYmd}T${hhmm}:00Z`);
  const offsetMs = wallClockDeltaMs(provisional, tz);
  return new Date(provisional.getTime() - offsetMs);
}

/**
 * Minutes the check-in exceeded the configured workday start.
 *
 * The day-start instant is built from `dateYmd` + `workdayStart` in `tz` via
 * {@link zonedTimeToUtc}. Check-ins at or within `graceMin` minutes of the
 * start return 0 (the grace window makes the check-in count as on time);
 * beyond the grace window the FULL minutes past the day start are returned
 * (grace is a tolerance threshold, not a deduction).
 */
export function computeLateMinutes(
  checkInIso: string,
  dateYmd: string,
  workdayStart: string,
  graceMin: number,
  tz: string,
): number {
  const dayStart = zonedTimeToUtc(dateYmd, workdayStart, tz);
  const rawLateMin = Math.floor((new Date(checkInIso).getTime() - dayStart.getTime()) / 60_000);
  return rawLateMin > graceMin ? rawLateMin : 0;
}

/** Status assigned at check-in time: late once the grace window is exceeded. */
export function deriveOnCheckIn(lateMinutes: number): Extract<AttendanceStatus, 'present' | 'late'> {
  return lateMinutes > 0 ? 'late' : 'present';
}

/** Worked and overtime minutes for a completed day. */
export function computeWorkSummary(
  checkInIso: string,
  checkOutIso: string,
  standardDayMin: number,
): { workedMinutes: number; overtimeMinutes: number } {
  const workedMinutes = minutesBetween(checkInIso, checkOutIso);
  return { workedMinutes, overtimeMinutes: Math.max(0, workedMinutes - standardDayMin) };
}

/** True when the calendar day `dateYmd` falls on Saturday/Sunday in `tz`. */
export function isWeekend(dateYmd: string, tz: string): boolean {
  // Noon avoids any ambiguity around DST transitions at midnight.
  const noon = zonedTimeToUtc(dateYmd, '12:00', tz);
  const weekday = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short' }).format(noon);
  return weekday === 'Sat' || weekday === 'Sun';
}

/** Number of weekdays (Mon-Fri) in a YYYY-MM month, evaluated in `tz`. */
export function weekdaysInMonth(month: string, tz: string): number {
  const [yearStr, monthStr] = month.split('-');
  const year = Number(yearStr);
  const monthNum = Number(monthStr);
  if (!Number.isInteger(year) || !Number.isInteger(monthNum) || monthNum < 1 || monthNum > 12) {
    return 0;
  }
  // Day 0 of the next month = last day of this month.
  const daysInMonth = new Date(Date.UTC(year, monthNum, 0)).getUTCDate();
  let count = 0;
  for (let day = 1; day <= daysInMonth; day += 1) {
    const ymd = `${month}-${String(day).padStart(2, '0')}`;
    if (!isWeekend(ymd, tz)) count += 1;
  }
  return count;
}

/**
 * Attendance rate as 0..100 with one decimal:
 * (present + late + half * 0.5) / workingDays, clamped.
 */
export function attendanceRatePct(
  presentDays: number,
  lateDays: number,
  halfDays: number,
  workingDays: number,
): number {
  if (workingDays <= 0) return 0;
  const rate = ((presentDays + lateDays + halfDays * 0.5) / workingDays) * 100;
  return Math.round(Math.min(100, Math.max(0, rate)) * 10) / 10;
}
