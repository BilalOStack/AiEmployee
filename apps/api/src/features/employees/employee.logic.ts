/**
 * Pure employee business logic — naming, change-diffing and search-token
 * derivation only. No I/O, no environment access, no Firestore, so every
 * function here is deterministic and unit-testable in isolation.
 */
import type { EmployeeDoc, SalaryInfo } from '@worksphere/shared';

/** Structured before/after snapshot, keyed by changed field. */
export type HistoryChanges = Record<string, { from: unknown; to: unknown }>;

/** Display name used in history entries, notifications and audit lines. */
export function fullName(e: Pick<EmployeeDoc, 'firstName' | 'lastName'>): string {
  return `${e.firstName} ${e.lastName}`.trim();
}

/** True when the two salary records differ in any field (null-safe). */
export function salaryChanged(before: SalaryInfo | null, after: SalaryInfo | null): boolean {
  if (before === null || after === null) return before !== after;
  return (
    before.amount !== after.amount ||
    before.currency !== after.currency ||
    before.period !== after.period ||
    before.effectiveDate !== after.effectiveDate
  );
}

/**
 * Diff the fields that warrant an employment-history entry
 * (salary / status / department / job title) into a changes record.
 */
export function buildHistoryChanges(
  before: Pick<EmployeeDoc, 'salary' | 'status' | 'departmentId' | 'departmentName' | 'jobTitle'>,
  after: Pick<EmployeeDoc, 'salary' | 'status' | 'departmentId' | 'departmentName' | 'jobTitle'>,
): HistoryChanges {
  const changes: HistoryChanges = {};
  if (salaryChanged(before.salary, after.salary)) {
    changes['salary'] = { from: before.salary, to: after.salary };
  }
  if (before.status !== after.status) {
    changes['status'] = { from: before.status, to: after.status };
  }
  if (before.departmentId !== after.departmentId) {
    changes['departmentId'] = { from: before.departmentId, to: after.departmentId };
    changes['departmentName'] = { from: before.departmentName, to: after.departmentName };
  }
  if (before.jobTitle !== after.jobTitle) {
    changes['jobTitle'] = { from: before.jobTitle, to: after.jobTitle };
  }
  return changes;
}

/** Longest prefix indexed per word — keeps the token array bounded. */
const MAX_PREFIX_LENGTH = 25;

/**
 * Denormalized search index: lowercase prefixes of first name, last name,
 * full name, the email local part and the employee code. A search term then
 * matches via a single Firestore `array-contains` on the lowercased term.
 */
export function buildSearchTokens(source: {
  firstName: string;
  lastName: string;
  email: string;
  employeeCode: string;
}): string[] {
  const words = new Set<string>();
  const addWord = (raw: string): void => {
    const word = raw.trim().toLowerCase();
    if (word) words.add(word);
  };

  addWord(source.firstName);
  addWord(source.lastName);
  addWord(`${source.firstName} ${source.lastName}`);
  addWord(source.email.split('@')[0] ?? '');
  addWord(source.employeeCode);

  const tokens = new Set<string>();
  for (const word of words) {
    const maxLen = Math.min(word.length, MAX_PREFIX_LENGTH);
    for (let len = 1; len <= maxLen; len += 1) {
      tokens.add(word.slice(0, len));
    }
  }
  return [...tokens];
}
