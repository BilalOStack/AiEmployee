import { FieldValue, type Query } from 'firebase-admin/firestore';
import {
  COLLECTIONS,
  type LeaveBalanceDoc,
  type LeaveListQuery,
  type LeaveRequestDoc,
  type LeaveType,
} from '@worksphere/shared';
import { firestore } from '../../config/firebase.js';
import { BaseRepository } from '../../repositories/baseRepository.js';
import { DEFAULT_ENTITLEMENTS, emptyBalances } from './leave.logic.js';

/** Optional visibility narrowing applied by the service before querying. */
export interface LeaveListScope {
  /** Restrict results to these employee ids (team scope). */
  employeeIds?: string[];
  /** Restrict results to this department. */
  departmentId?: string;
}

export class LeaveRequestRepository extends BaseRepository<LeaveRequestDoc> {
  constructor() {
    super(COLLECTIONS.LEAVE_REQUESTS);
  }

  /**
   * Filtered, paginated listing ordered newest-first.
   *
   * Single-employee filters (explicit `employeeId`, or a one-member scope) and
   * department/status/type/year filters run fully in Firestore with offset
   * pagination. For a multi-member team scope, Firestore `in` is capped and
   * composes poorly with range filters, so we narrow with the indexed filters
   * first, then filter by the allowed employee ids and paginate IN MEMORY —
   * acceptable at team scale.
   */
  async list(
    query: LeaveListQuery,
    scope: LeaveListScope = {},
  ): Promise<{ items: LeaveRequestDoc[]; total: number }> {
    const scopedIds = scope.employeeIds;
    const singleEmployeeId =
      query.employeeId ?? (scopedIds && scopedIds.length === 1 ? scopedIds[0] : undefined);

    let q: Query = this.collection;
    if (singleEmployeeId) q = q.where('employeeId', '==', singleEmployeeId);
    const departmentId = query.departmentId ?? scope.departmentId;
    if (departmentId) q = q.where('departmentId', '==', departmentId);
    if (query.status) q = q.where('status', '==', query.status);
    if (query.type) q = q.where('type', '==', query.type);
    if (query.year !== undefined) {
      q = q
        .where('startDate', '>=', `${query.year}-01-01`)
        .where('startDate', '<=', `${query.year}-12-31`)
        // Firestore requires the first orderBy to match the range-filtered field.
        .orderBy('startDate', 'desc');
    }
    q = q.orderBy('createdAt', 'desc');

    if (!singleEmployeeId && scopedIds && scopedIds.length > 0) {
      const allowed = new Set(scopedIds);
      const matching = (await this.runQuery(q)).filter((doc) => allowed.has(doc.employeeId));
      const start = (query.page - 1) * query.pageSize;
      return { items: matching.slice(start, start + query.pageSize), total: matching.length };
    }

    return this.paginate(q, query.page, query.pageSize);
  }

  /**
   * Requests whose inclusive date range intersects `startYmd`..`endYmd`.
   * Firestore narrows on `startDate <= endYmd`; the complementary
   * `endDate >= startYmd` half of the overlap test runs in memory (Firestore
   * allows range filters on a single field per query).
   */
  async findOverlapping(
    employeeId: string,
    startYmd: string,
    endYmd: string,
  ): Promise<LeaveRequestDoc[]> {
    const candidates = await this.runQuery(
      this.collection.where('employeeId', '==', employeeId).where('startDate', '<=', endYmd),
    );
    return candidates.filter((doc) => doc.endDate >= startYmd);
  }

  /**
   * Approved + pending requests whose range overlaps the YYYY-MM month
   * (lexicographic bounds `month-01`..`month-31` are safe for YYYY-MM-DD).
   * Status and the `endDate` half of the overlap test are filtered in memory.
   */
  async listApprovedOrPendingInMonth(
    month: string,
    departmentId?: string,
  ): Promise<LeaveRequestDoc[]> {
    let q: Query = this.collection.where('startDate', '<=', `${month}-31`);
    if (departmentId) q = q.where('departmentId', '==', departmentId);
    const monthStart = `${month}-01`;
    const candidates = await this.runQuery(q);
    return candidates.filter(
      (doc) =>
        doc.endDate >= monthStart && (doc.status === 'approved' || doc.status === 'pending'),
    );
  }
}

export class LeaveBalanceRepository extends BaseRepository<LeaveBalanceDoc> {
  constructor() {
    super(COLLECTIONS.LEAVE_BALANCES);
  }

  /** Doc id convention: `${employeeId}_${year}` — one deterministic doc per employee-year. */
  static docId(employeeId: string, year: number): string {
    return `${employeeId}_${year}`;
  }

  /** The employee's balance doc for a year, seeded from defaults on first access. */
  async getOrCreate(employeeId: string, year: number): Promise<LeaveBalanceDoc> {
    const id = LeaveBalanceRepository.docId(employeeId, year);
    const existing = await this.findById(id);
    if (existing) return existing;
    return this.create({ employeeId, year, balances: emptyBalances() }, id);
  }

  /**
   * Atomically mutate one leave-type bucket inside a Firestore transaction.
   * The doc is created (seeded from defaults) when missing, so concurrent
   * request/review/cancel flows can never lose an update.
   */
  async applyDelta(
    employeeId: string,
    year: number,
    type: LeaveType,
    delta: { entitledSet?: number; usedDelta?: number; pendingDelta?: number },
  ): Promise<LeaveBalanceDoc> {
    const id = LeaveBalanceRepository.docId(employeeId, year);
    const ref = this.collection.doc(id);

    await firestore.runTransaction(async (txn) => {
      const snap = await txn.get(ref);
      const stored = snap.exists
        ? ((snap.data()?.balances ?? {}) as Partial<LeaveBalanceDoc['balances']>)
        : {};
      const balances: LeaveBalanceDoc['balances'] = { ...emptyBalances(), ...stored };
      const current = balances[type] ?? {
        entitled: DEFAULT_ENTITLEMENTS[type],
        used: 0,
        pending: 0,
      };

      balances[type] = {
        entitled: delta.entitledSet ?? current.entitled,
        used: Math.max(0, current.used + (delta.usedDelta ?? 0)),
        pending: Math.max(0, current.pending + (delta.pendingDelta ?? 0)),
      };

      const now = FieldValue.serverTimestamp();
      if (snap.exists) {
        txn.update(ref, { balances, updatedAt: now });
      } else {
        txn.set(ref, { employeeId, year, balances, createdAt: now, updatedAt: now });
      }
    });

    return this.findByIdOrThrow(id, 'Leave balance');
  }
}

export const leaveRequestRepo = new LeaveRequestRepository();
export const leaveBalanceRepo = new LeaveBalanceRepository();
