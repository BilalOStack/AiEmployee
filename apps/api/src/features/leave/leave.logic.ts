/**
 * Pure leave business logic — calendar math and balance seeding only.
 * No I/O, no environment access, no Firestore: everything here is
 * deterministic given its inputs, so it can be unit-tested in isolation.
 *
 * Calendar days (YYYY-MM-DD) are timezone-agnostic labels; iterating them in
 * UTC is exact because UTC has no DST transitions.
 */
import { LEAVE_TYPES, type LeaveBalanceDoc, type LeaveType } from '@worksphere/shared';

const DAY_MS = 86_400_000;

/** Default yearly entitlement (business days) per leave type. */
export const DEFAULT_ENTITLEMENTS: Record<LeaveType, number> = {
  annual: 21,
  sick: 10,
  unpaid: 365,
  maternity: 90,
  paternity: 14,
  bereavement: 5,
  other: 5,
};

/**
 * Every business day (Mon-Fri) in the inclusive `startYmd`..`endYmd` range,
 * as YYYY-MM-DD strings. Returns [] for invalid or inverted ranges.
 */
export function eachBusinessDay(startYmd: string, endYmd: string): string[] {
  const start = new Date(`${startYmd}T00:00:00Z`);
  const end = new Date(`${endYmd}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return [];

  const days: string[] = [];
  for (let t = start.getTime(); t <= end.getTime(); t += DAY_MS) {
    const day = new Date(t);
    const weekday = day.getUTCDay(); // 0 = Sunday, 6 = Saturday
    if (weekday !== 0 && weekday !== 6) days.push(day.toISOString().slice(0, 10));
  }
  return days;
}

/** Inclusive count of business days (Mon-Fri) between two YYYY-MM-DD dates. */
export function businessDaysBetween(startYmd: string, endYmd: string): number {
  return eachBusinessDay(startYmd, endYmd).length;
}

/** Fresh per-type balances seeded from {@link DEFAULT_ENTITLEMENTS} with nothing used or pending. */
export function emptyBalances(): LeaveBalanceDoc['balances'] {
  const balances = {} as LeaveBalanceDoc['balances'];
  for (const type of LEAVE_TYPES) {
    balances[type] = { entitled: DEFAULT_ENTITLEMENTS[type], used: 0, pending: 0 };
  }
  return balances;
}

/** Calendar year a YYYY-MM-DD date belongs to. */
export function yearOfYmd(ymd: string): number {
  return Number(ymd.slice(0, 4));
}

/** The current calendar year as observed in the given IANA timezone. */
export function currentYearInTz(tz: string): number {
  return Number(
    new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric' }).format(new Date()),
  );
}
