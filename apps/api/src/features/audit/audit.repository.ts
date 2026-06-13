import type { Query } from 'firebase-admin/firestore';
import { COLLECTIONS, type AuditListQuery, type AuditLogDoc } from '@worksphere/shared';
import { BaseRepository } from '../../repositories/baseRepository.js';

export class AuditQueryRepository extends BaseRepository<AuditLogDoc> {
  constructor() { super(COLLECTIONS.AUDIT_LOGS); }

  async list(query: AuditListQuery): Promise<{ items: AuditLogDoc[]; total: number }> {
    let q: Query = this.collection;
    if (query.action) q = q.where('action', '==', query.action);
    if (query.actorId) q = q.where('actorId', '==', query.actorId);
    if (query.severity) q = q.where('severity', '==', query.severity);
    q = q.orderBy('createdAt', 'desc');
    const result = await this.paginate(q, query.page, query.pageSize);
    // Date range filter in memory (Firestore requires index for range+ordering together)
    if (query.from || query.to) {
      const filtered = result.items.filter((log) => {
        if (query.from && log.createdAt < query.from) return false;
        if (query.to && log.createdAt > query.to) return false;
        return true;
      });
      return { items: filtered, total: filtered.length };
    }
    return result;
  }
}

export const auditQueryRepository = new AuditQueryRepository();
