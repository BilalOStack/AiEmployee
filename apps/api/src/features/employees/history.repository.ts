/**
 * Employment history — append-only `employees/{id}/history` subcollection.
 * BaseRepository targets top-level collections, so this repository talks to
 * Firestore directly for the nested path.
 */
import {
  FieldValue,
  Timestamp,
  type CollectionReference,
  type DocumentData,
} from 'firebase-admin/firestore';
import { COLLECTIONS, SUBCOLLECTIONS, type EmploymentHistoryEntry } from '@worksphere/shared';
import { firestore } from '../../config/firebase.js';

export type NewHistoryEntry = Omit<EmploymentHistoryEntry, 'id' | 'createdAt' | 'updatedAt'>;

/** Convert Firestore Timestamps to ISO strings recursively (mirrors BaseRepository). */
function serialize(value: unknown): unknown {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(serialize);
  if (value && typeof value === 'object' && value.constructor === Object) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, serialize(v)]));
  }
  return value;
}

function toEntity(id: string, data: DocumentData): EmploymentHistoryEntry {
  return { ...(serialize(data) as Record<string, unknown>), id } as EmploymentHistoryEntry;
}

export class HistoryRepository {
  private entries(employeeId: string): CollectionReference {
    return firestore
      .collection(COLLECTIONS.EMPLOYEES)
      .doc(employeeId)
      .collection(SUBCOLLECTIONS.EMPLOYMENT_HISTORY);
  }

  async addEntry(employeeId: string, entry: NewHistoryEntry): Promise<EmploymentHistoryEntry> {
    const ref = this.entries(employeeId).doc();
    const now = FieldValue.serverTimestamp();
    await ref.set({ ...entry, createdAt: now, updatedAt: now });
    const snap = await ref.get();
    return toEntity(snap.id, snap.data()!);
  }

  /** Full employment timeline, newest effective date first. */
  async listForEmployee(employeeId: string): Promise<EmploymentHistoryEntry[]> {
    const snap = await this.entries(employeeId).orderBy('effectiveDate', 'desc').get();
    return snap.docs.map((d) => toEntity(d.id, d.data()));
  }
}

export const historyRepository = new HistoryRepository();
