/**
 * Cross-domain read-only lookups the attendance feature needs (employee
 * profiles and users). Kept inside this feature folder so attendance stays
 * self-contained instead of importing from other feature folders.
 */
import { COLLECTIONS, type EmployeeDoc, type Role, type UserDoc } from '@worksphere/shared';
import { BaseRepository } from '../../repositories/baseRepository.js';

export class EmployeeLookupRepository extends BaseRepository<EmployeeDoc> {
  constructor() {
    super(COLLECTIONS.EMPLOYEES);
  }

  /** All employees with HR status `active`. */
  async findActive(): Promise<EmployeeDoc[]> {
    return this.runQuery(this.collection.where('status', '==', 'active'));
  }

  /** The employee profile linked to a users/{id} document, if any. */
  async findByUserId(userId: string): Promise<EmployeeDoc | null> {
    const matches = await this.runQuery(this.collection.where('userId', '==', userId).limit(1));
    return matches[0] ?? null;
  }

  /** Direct reports of a team leader (managerId is a users/{id}). */
  async findByManagerId(managerId: string): Promise<EmployeeDoc[]> {
    return this.runQuery(this.collection.where('managerId', '==', managerId));
  }
}

export class UserLookupRepository extends BaseRepository<UserDoc> {
  constructor() {
    super(COLLECTIONS.USERS);
  }

  async findByRole(role: Role): Promise<UserDoc[]> {
    return this.runQuery(this.collection.where('role', '==', role));
  }
}

export const employeeLookupRepo = new EmployeeLookupRepository();
export const userLookupRepo = new UserLookupRepository();
