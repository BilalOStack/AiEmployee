import { FieldValue } from 'firebase-admin/firestore';
import { COLLECTIONS, type DepartmentDoc } from '@worksphere/shared';
import { logger } from '../../lib/logger.js';
import { BaseRepository } from '../../repositories/baseRepository.js';

export class DepartmentRepository extends BaseRepository<DepartmentDoc> {
  constructor() {
    super(COLLECTIONS.DEPARTMENTS);
  }

  async listAll(): Promise<DepartmentDoc[]> {
    return this.runQuery(this.collection.orderBy('name', 'asc'));
  }

  async findByName(name: string): Promise<DepartmentDoc | null> {
    const matches = await this.runQuery(this.collection.where('name', '==', name).limit(1));
    return matches[0] ?? null;
  }

  /**
   * Atomically adjust the denormalized `employeeCount` when an employee is
   * assigned to / unassigned from the department. Tolerant of a missing doc —
   * a stale counter must never break the employee write that triggered it.
   */
  async adjustEmployeeCount(id: string, delta: number): Promise<void> {
    try {
      await this.collection.doc(id).update({
        employeeCount: FieldValue.increment(delta),
        updatedAt: FieldValue.serverTimestamp(),
      });
    } catch (err) {
      logger.warn('Failed to adjust department employeeCount', {
        departmentId: id,
        delta,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
}

export const departmentRepository = new DepartmentRepository();
