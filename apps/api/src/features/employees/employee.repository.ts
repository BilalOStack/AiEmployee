import { FieldValue, type DocumentData, type Query } from 'firebase-admin/firestore';
import {
  COLLECTIONS,
  type EmployeeDoc,
  type EmployeeListQuery,
  type UserDoc,
} from '@worksphere/shared';
import { firestore } from '../../config/firebase.js';
import { BaseRepository } from '../../repositories/baseRepository.js';
import { buildSearchTokens } from './employee.logic.js';

type NewEmployee = Omit<EmployeeDoc, 'id' | 'createdAt' | 'updatedAt'>;
type EmployeePatch = Partial<Omit<EmployeeDoc, 'id' | 'createdAt'>>;
/** Internal write shape — `searchTokens` is denormalized for prefix search and never exposed on the API type. */
type EmployeePatchWithTokens = EmployeePatch & { searchTokens?: string[] };

export class EmployeeRepository extends BaseRepository<EmployeeDoc> {
  constructor() {
    super(COLLECTIONS.EMPLOYEES);
  }

  /** Strip the internal search index before documents leave the repository. */
  protected override toEntity(id: string, data: DocumentData): EmployeeDoc {
    const entity = super.toEntity(id, data) as EmployeeDoc & { searchTokens?: string[] };
    delete entity.searchTokens;
    return entity;
  }

  /** Create with the derived search-token index. */
  override async create(data: NewEmployee, id?: string): Promise<EmployeeDoc> {
    const withTokens: NewEmployee & { searchTokens: string[] } = {
      ...data,
      searchTokens: buildSearchTokens(data),
    };
    return super.create(withTokens, id);
  }

  /** Update, re-deriving search tokens whenever an indexed source field changes. */
  override async update(id: string, data: EmployeePatch): Promise<EmployeeDoc> {
    const touchesTokens =
      data.firstName !== undefined ||
      data.lastName !== undefined ||
      data.email !== undefined ||
      data.employeeCode !== undefined;
    if (!touchesTokens) return super.update(id, data);

    const current = await this.findByIdOrThrow(id, 'Employee');
    const patch: EmployeePatchWithTokens = {
      ...data,
      searchTokens: buildSearchTokens({
        firstName: data.firstName ?? current.firstName,
        lastName: data.lastName ?? current.lastName,
        email: data.email ?? current.email,
        employeeCode: data.employeeCode ?? current.employeeCode,
      }),
    };
    return super.update(id, patch);
  }

  /**
   * Filtered, paginated listing. `search` matches name/email/code prefixes via
   * `array-contains` on the denormalized token index. Combining search or
   * equality filters with a non-default sort requires the matching Firestore
   * composite index.
   */
  async list(
    query: EmployeeListQuery,
    restrictToManagerId?: string,
  ): Promise<{ items: EmployeeDoc[]; total: number }> {
    let q: Query = this.collection;
    if (restrictToManagerId) q = q.where('managerId', '==', restrictToManagerId);
    if (query.departmentId) q = q.where('departmentId', '==', query.departmentId);
    if (query.status) q = q.where('status', '==', query.status);
    if (query.employmentType) q = q.where('employmentType', '==', query.employmentType);
    const search = query.search?.trim().toLowerCase();
    if (search) q = q.where('searchTokens', 'array-contains', search);
    q = q.orderBy(query.sortBy, query.sortOrder);
    return this.paginate(q, query.page, query.pageSize);
  }

  async findByEmail(email: string): Promise<EmployeeDoc | null> {
    const matches = await this.runQuery(
      this.collection.where('email', '==', email.toLowerCase()).limit(1),
    );
    return matches[0] ?? null;
  }

  /** The employee profile linked to a users/{id} document, if any. */
  async findByUserId(userId: string): Promise<EmployeeDoc | null> {
    const matches = await this.runQuery(this.collection.where('userId', '==', userId).limit(1));
    return matches[0] ?? null;
  }

  /** All employees with HR status `active`. */
  async findActive(): Promise<EmployeeDoc[]> {
    return this.runQuery(this.collection.where('status', '==', 'active'));
  }

  /** True when at least one employee (any status) is assigned to the department. */
  async existsInDepartment(departmentId: string): Promise<boolean> {
    const snap = await this.collection.where('departmentId', '==', departmentId).limit(1).get();
    return !snap.empty;
  }

  /** Re-sync the denormalized `departmentName` after a department rename. */
  async syncDepartmentName(departmentId: string, departmentName: string): Promise<void> {
    const snap = await this.collection.where('departmentId', '==', departmentId).get();
    const docs = snap.docs;
    const BATCH_SIZE = 400; // Firestore batch limit is 500 writes
    for (let i = 0; i < docs.length; i += BATCH_SIZE) {
      const batch = firestore.batch();
      for (const doc of docs.slice(i, i + BATCH_SIZE)) {
        batch.update(doc.ref, { departmentName, updatedAt: FieldValue.serverTimestamp() });
      }
      await batch.commit();
    }
  }

  /**
   * Next sequential employee code (`WS-0001`, `WS-0002`, ...) from the
   * `companySettings/counters` doc, allocated inside a transaction so
   * concurrent creates can never collide.
   */
  async nextEmployeeCode(): Promise<string> {
    const counterRef = firestore.collection(COLLECTIONS.COMPANY_SETTINGS).doc('counters');
    const seq = await firestore.runTransaction(async (tx) => {
      const snap = await tx.get(counterRef);
      const data = (snap.data() ?? {}) as Record<string, unknown>;
      const current = typeof data['employeeSeq'] === 'number' ? data['employeeSeq'] : 0;
      const next = current + 1;
      tx.set(counterRef, { employeeSeq: next }, { merge: true });
      return next;
    });
    return `WS-${String(seq).padStart(4, '0')}`;
  }
}

/**
 * Minimal cross-domain access to `users` docs, kept inside this feature
 * folder so employees stays self-contained: lets HR onboarding link a
 * pre-existing account (userId <-> employeeId) by email.
 */
export class UserLinkRepository extends BaseRepository<UserDoc> {
  constructor() {
    super(COLLECTIONS.USERS);
  }

  async findByEmail(email: string): Promise<UserDoc | null> {
    const matches = await this.runQuery(
      this.collection.where('email', '==', email.toLowerCase()).limit(1),
    );
    return matches[0] ?? null;
  }

  async setEmployeeId(userId: string, employeeId: string | null): Promise<void> {
    await this.collection.doc(userId).update({
      employeeId,
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
}

export const employeeRepository = new EmployeeRepository();
export const userLinkRepository = new UserLinkRepository();
