import type { Role, UserDoc } from '@worksphere/shared';
import { COLLECTIONS } from '@worksphere/shared';
import { BaseRepository } from '../../repositories/baseRepository.js';

type UserCreate = Omit<UserDoc, 'id' | 'createdAt' | 'updatedAt'>;
type UserUpdate = Partial<Omit<UserDoc, 'id' | 'createdAt'>>;

/**
 * Firestore `users` collection. Alongside the UserDoc fields we persist a
 * denormalized `displayNameLower` field (maintained on every create/update)
 * so the admin list can do case-insensitive prefix search server-side.
 */
export class UserRepository extends BaseRepository<UserDoc> {
  constructor() {
    super(COLLECTIONS.USERS);
  }

  override create(data: UserCreate, id?: string): Promise<UserDoc> {
    const stored: UserCreate & { displayNameLower: string } = {
      ...data,
      displayNameLower: data.displayName.toLowerCase(),
    };
    return super.create(stored, id);
  }

  override update(id: string, data: UserUpdate): Promise<UserDoc> {
    const stored: UserUpdate & { displayNameLower?: string } =
      data.displayName === undefined
        ? data
        : { ...data, displayNameLower: data.displayName.toLowerCase() };
    return super.update(id, stored);
  }

  async findByEmail(email: string): Promise<UserDoc | null> {
    const matches = await this.runQuery(
      this.collection.where('email', '==', email.toLowerCase()).limit(1),
    );
    return matches[0] ?? null;
  }

  async findByRole(role: Role): Promise<UserDoc[]> {
    return this.runQuery(this.collection.where('role', '==', role));
  }

  async setRole(id: string, role: Role): Promise<UserDoc> {
    return this.update(id, { role });
  }

  async setActive(id: string, isActive: boolean): Promise<UserDoc> {
    return this.update(id, { isActive });
  }

  /**
   * Paginated listing. `search` matches a case-insensitive prefix of the
   * display name (lexicographic range on `displayNameLower`) or the exact
   * email. The two result sets are merged and paginated in memory — fine at
   * admin-screen scale; the unfiltered path paginates in Firestore.
   */
  async list(params: {
    search?: string;
    page: number;
    pageSize: number;
  }): Promise<{ items: UserDoc[]; total: number }> {
    const search = params.search?.trim().toLowerCase();
    if (!search) {
      return this.paginate(
        this.collection.orderBy('createdAt', 'desc'),
        params.page,
        params.pageSize,
      );
    }

    const [byName, byEmail] = await Promise.all([
      this.runQuery(
        this.collection
          .where('displayNameLower', '>=', search)
          .where('displayNameLower', '<=', `${search}\uf8ff`)
          .orderBy('displayNameLower', 'asc'),
      ),
      this.runQuery(this.collection.where('email', '==', search).limit(1)),
    ]);

    const seen = new Set<string>();
    const merged = [...byName, ...byEmail].filter((user) => {
      if (seen.has(user.id)) return false;
      seen.add(user.id);
      return true;
    });

    const start = (params.page - 1) * params.pageSize;
    return { items: merged.slice(start, start + params.pageSize), total: merged.length };
  }
}

export const userRepository = new UserRepository();
