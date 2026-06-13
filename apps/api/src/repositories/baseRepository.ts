import {
  FieldValue,
  Timestamp,
  type CollectionReference,
  type DocumentData,
  type Query,
} from 'firebase-admin/firestore';
import type { BaseDocument } from '@worksphere/shared';
import { firestore } from '../config/firebase.js';
import { NotFoundError } from '../lib/errors.js';

/** Convert Firestore Timestamps to ISO strings recursively (one level deep is enough for our models). */
function serialize(value: unknown): unknown {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(serialize);
  if (value && typeof value === 'object' && value.constructor === Object) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, serialize(v)]));
  }
  return value;
}

/**
 * Generic Firestore repository. Feature repositories extend this and add
 * domain queries; services never touch the Firestore SDK directly.
 */
export abstract class BaseRepository<T extends BaseDocument> {
  protected readonly collection: CollectionReference;

  constructor(collectionName: string) {
    this.collection = firestore.collection(collectionName);
  }

  protected toEntity(id: string, data: DocumentData): T {
    return { ...(serialize(data) as Record<string, unknown>), id } as T;
  }

  async findById(id: string): Promise<T | null> {
    const snap = await this.collection.doc(id).get();
    return snap.exists ? this.toEntity(snap.id, snap.data()!) : null;
  }

  async findByIdOrThrow(id: string, resourceName = 'Resource'): Promise<T> {
    const entity = await this.findById(id);
    if (!entity) throw new NotFoundError(resourceName);
    return entity;
  }

  /** Create with auto id, or with the provided id when given. */
  async create(data: Omit<T, 'id' | 'createdAt' | 'updatedAt'>, id?: string): Promise<T> {
    const ref = id ? this.collection.doc(id) : this.collection.doc();
    const now = FieldValue.serverTimestamp();
    await ref.set({ ...data, createdAt: now, updatedAt: now });
    const snap = await ref.get();
    return this.toEntity(snap.id, snap.data()!);
  }

  async update(id: string, data: Partial<Omit<T, 'id' | 'createdAt'>>): Promise<T> {
    const ref = this.collection.doc(id);
    await ref.update({ ...data, updatedAt: FieldValue.serverTimestamp() });
    const snap = await ref.get();
    return this.toEntity(snap.id, snap.data()!);
  }

  async delete(id: string): Promise<void> {
    await this.collection.doc(id).delete();
  }

  protected async runQuery(query: Query): Promise<T[]> {
    const snap = await query.get();
    return snap.docs.map((d) => this.toEntity(d.id, d.data()));
  }

  /**
   * Offset pagination. Firestore offset still bills for skipped docs, which
   * is acceptable at HR-tool scale; hot paths should use cursor queries.
   */
  protected async paginate(
    query: Query,
    page: number,
    pageSize: number,
  ): Promise<{ items: T[]; total: number }> {
    const countSnap = await query.count().get();
    const total = countSnap.data().count;
    const snap = await query
      .offset((page - 1) * pageSize)
      .limit(pageSize)
      .get();
    return { items: snap.docs.map((d) => this.toEntity(d.id, d.data())), total };
  }
}
