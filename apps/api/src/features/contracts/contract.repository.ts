import type { Query } from 'firebase-admin/firestore';
import { COLLECTIONS, type ContractDoc, type ContractListQuery } from '@worksphere/shared';
import { firestore } from '../../config/firebase.js';
import { BaseRepository } from '../../repositories/baseRepository.js';

export class ContractRepository extends BaseRepository<ContractDoc> {
  constructor() { super(COLLECTIONS.CONTRACTS); }

  async list(
    query: ContractListQuery,
    scope?: { employeeId?: string },
  ): Promise<{ items: ContractDoc[]; total: number }> {
    let q: Query = this.collection;
    if (scope?.employeeId) q = q.where('employeeId', '==', scope.employeeId);
    if (query.employeeId) q = q.where('employeeId', '==', query.employeeId);
    if (query.status) q = q.where('status', '==', query.status);
    if (query.type) q = q.where('type', '==', query.type);
    q = q.orderBy('createdAt', 'desc');
    const { items, total } = await this.paginate(q, query.page, query.pageSize);

    // expiringWithinDays filter — applied in memory because Firestore can't combine
    // range on endDate with equality on status in a single query
    if (query.expiringWithinDays) {
      const now = new Date();
      const cutoff = new Date(now.getTime() + query.expiringWithinDays * 86400000);
      const filtered = items.filter(
        (c) => c.endDate && new Date(c.endDate) <= cutoff && new Date(c.endDate) >= now,
      );
      return { items: filtered, total: filtered.length };
    }
    return { items, total };
  }

  async findActiveForEmployee(employeeId: string): Promise<ContractDoc | null> {
    const matches = await this.runQuery(
      this.collection
        .where('employeeId', '==', employeeId)
        .where('status', 'in', ['active', 'expiring_soon'])
        .orderBy('createdAt', 'desc')
        .limit(1),
    );
    return matches[0] ?? null;
  }

  async listNeedingStatusSweep(): Promise<ContractDoc[]> {
    return this.runQuery(
      this.collection.where('status', 'in', ['active', 'expiring_soon']),
    );
  }

  async nextSeq(year: number): Promise<number> {
    const key = `contractSeq_${year}`;
    const ref = firestore.collection(COLLECTIONS.COMPANY_SETTINGS).doc('counters');
    return firestore.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const data = (snap.data() ?? {}) as Record<string, unknown>;
      const current = typeof data[key] === 'number' ? (data[key] as number) : 0;
      const next = current + 1;
      tx.set(ref, { [key]: next }, { merge: true });
      return next;
    });
  }
}

export const contractRepository = new ContractRepository();
