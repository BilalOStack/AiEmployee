/**
 * Employee documents — `employees/{id}/documents` subcollection metadata
 * (the binary itself lives in Firebase Storage; see storage.service.ts).
 * BaseRepository targets top-level collections, so this repository talks to
 * Firestore directly for the nested path.
 */
import {
  FieldValue,
  Timestamp,
  type CollectionReference,
  type DocumentData,
} from 'firebase-admin/firestore';
import { COLLECTIONS, SUBCOLLECTIONS, type EmployeeDocument } from '@worksphere/shared';
import { firestore } from '../../config/firebase.js';

export type NewEmployeeDocument = Omit<EmployeeDocument, 'id' | 'createdAt' | 'updatedAt'>;

/** Convert Firestore Timestamps to ISO strings recursively (mirrors BaseRepository). */
function serialize(value: unknown): unknown {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(serialize);
  if (value && typeof value === 'object' && value.constructor === Object) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, serialize(v)]));
  }
  return value;
}

function toEntity(id: string, data: DocumentData): EmployeeDocument {
  return { ...(serialize(data) as Record<string, unknown>), id } as EmployeeDocument;
}

export class DocumentRepository {
  private docs(employeeId: string): CollectionReference {
    return firestore
      .collection(COLLECTIONS.EMPLOYEES)
      .doc(employeeId)
      .collection(SUBCOLLECTIONS.EMPLOYEE_DOCUMENTS);
  }

  async addDocument(employeeId: string, doc: NewEmployeeDocument): Promise<EmployeeDocument> {
    const ref = this.docs(employeeId).doc();
    const now = FieldValue.serverTimestamp();
    await ref.set({ ...doc, createdAt: now, updatedAt: now });
    const snap = await ref.get();
    return toEntity(snap.id, snap.data()!);
  }

  /** All documents for the employee, newest upload first. */
  async listForEmployee(employeeId: string): Promise<EmployeeDocument[]> {
    const snap = await this.docs(employeeId).orderBy('createdAt', 'desc').get();
    return snap.docs.map((d) => toEntity(d.id, d.data()));
  }

  async findById(employeeId: string, docId: string): Promise<EmployeeDocument | null> {
    const snap = await this.docs(employeeId).doc(docId).get();
    return snap.exists ? toEntity(snap.id, snap.data()!) : null;
  }

  async delete(employeeId: string, docId: string): Promise<void> {
    await this.docs(employeeId).doc(docId).delete();
  }
}

export const documentRepository = new DocumentRepository();
