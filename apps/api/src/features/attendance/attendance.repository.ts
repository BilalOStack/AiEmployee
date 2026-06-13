import type { Query } from 'firebase-admin/firestore';
import { COLLECTIONS, type AttendanceDoc, type AttendanceListQuery } from '@worksphere/shared';
import { BaseRepository } from '../../repositories/baseRepository.js';

/** Optional visibility narrowing applied by the service before querying. */
export interface AttendanceListScope {
  /** Restrict results to these employee ids (team scope). */
  employeeIds?: string[];
  /** Restrict results to this department. */
  departmentId?: string;
}

export class AttendanceRepository extends BaseRepository<AttendanceDoc> {
  constructor() {
    super(COLLECTIONS.ATTENDANCE);
  }

  /** Doc id convention: `${employeeId}_${date}` — one upsertable doc per employee-day. */
  static dayDocId(employeeId: string, date: string): string {
    return `${employeeId}_${date}`;
  }

  /** The single attendance doc for an employee on a YYYY-MM-DD day, by deterministic id. */
  async findForDay(employeeId: string, date: string): Promise<AttendanceDoc | null> {
    return this.findById(AttendanceRepository.dayDocId(employeeId, date));
  }

  /** Every attendance doc for one calendar day (used by scheduled jobs). */
  async listForDate(date: string): Promise<AttendanceDoc[]> {
    return this.runQuery(this.collection.where('date', '==', date));
  }

  /**
   * Filtered, paginated listing.
   *
   * Single-employee filters (explicit `employeeId`, or a one-member scope) and
   * department/status/date-range filters run fully in Firestore with offset
   * pagination. For a multi-member team scope, Firestore `in` is capped at 10
   * values and composes poorly with the `date` range filter, so we narrow with
   * the indexed filters first, then filter by the allowed employee ids and
   * paginate IN MEMORY — acceptable at team scale (tens of docs per range).
   */
  async list(
    query: AttendanceListQuery,
    scope: AttendanceListScope = {},
  ): Promise<{ items: AttendanceDoc[]; total: number }> {
    const scopedIds = scope.employeeIds;
    const singleEmployeeId =
      query.employeeId ?? (scopedIds && scopedIds.length === 1 ? scopedIds[0] : undefined);

    let q: Query = this.collection;
    if (singleEmployeeId) q = q.where('employeeId', '==', singleEmployeeId);
    const departmentId = query.departmentId ?? scope.departmentId;
    if (departmentId) q = q.where('departmentId', '==', departmentId);
    if (query.status) q = q.where('status', '==', query.status);
    if (query.from) q = q.where('date', '>=', query.from);
    if (query.to) q = q.where('date', '<=', query.to);
    q = q.orderBy('date', 'desc');

    if (!singleEmployeeId && scopedIds && scopedIds.length > 0) {
      const allowed = new Set(scopedIds);
      const matching = (await this.runQuery(q)).filter((doc) => allowed.has(doc.employeeId));
      const start = (query.page - 1) * query.pageSize;
      return { items: matching.slice(start, start + query.pageSize), total: matching.length };
    }

    return this.paginate(q, query.page, query.pageSize);
  }

  /**
   * All docs of a YYYY-MM month via a lexicographic range on the `date` field
   * (`>= month-01`, `<= month-31` — safe because YYYY-MM-DD sorts as text).
   */
  async listForMonth(
    month: string,
    filter: { employeeId?: string; departmentId?: string } = {},
  ): Promise<AttendanceDoc[]> {
    let q: Query = this.collection;
    if (filter.employeeId) q = q.where('employeeId', '==', filter.employeeId);
    if (filter.departmentId) q = q.where('departmentId', '==', filter.departmentId);
    q = q
      .where('date', '>=', `${month}-01`)
      .where('date', '<=', `${month}-31`)
      .orderBy('date', 'asc');
    return this.runQuery(q);
  }
}

export const attendanceRepo = new AttendanceRepository();
