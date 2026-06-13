import { z } from 'zod';
import { changeRoleSchema, COLLECTIONS, PERMISSIONS, ROLES, type Role, type UserDoc } from '@worksphere/shared';
import { firestore } from '../../config/firebase.js';
import { BadRequestError, ConflictError, ForbiddenError } from '../../lib/errors.js';
import { recordAudit } from '../../services/audit.service.js';
import { notify } from '../../services/notification.service.js';
import { revokeAllForUser } from './token.service.js';
import { userRepository } from './user.repository.js';
import type { PaginationMeta } from '@worksphere/shared';

const statusSchema = z.object({ isActive: z.boolean() });

export async function listUsers(
  params: { search?: string; page?: number; pageSize?: number },
): Promise<{ items: UserDoc[]; meta: PaginationMeta }> {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 20;
  const result = await userRepository.list({ search: params.search, page, pageSize });
  const meta: PaginationMeta = {
    total: result.total,
    page,
    pageSize,
    totalPages: Math.ceil(result.total / pageSize),
  };
  return { items: result.items, meta };
}

export async function changeRole(
  actorId: string,
  actorName: string,
  actorRole: Role,
  targetId: string,
  input: z.infer<typeof changeRoleSchema>,
): Promise<UserDoc> {
  const target = await userRepository.findByIdOrThrow(targetId, 'User');

  // Prevent demoting the last super_admin
  if (target.role === ROLES.SUPER_ADMIN && input.role !== ROLES.SUPER_ADMIN) {
    const superAdmins = await userRepository.findByRole(ROLES.SUPER_ADMIN);
    const activeSuperAdmins = superAdmins.filter((u) => u.isActive && u.id !== targetId);
    if (activeSuperAdmins.length === 0) {
      throw new ConflictError('Cannot demote the last active Super Admin.');
    }
  }

  const updated = await userRepository.setRole(targetId, input.role as Role);

  await notify({
    userId: targetId,
    type: 'role_changed',
    title: 'Your role has been updated',
    body: `Your WorkSphere role is now: ${input.role.replace('_', ' ')}`,
    link: '/settings',
  });

  await recordAudit({
    action: 'user.role_changed',
    severity: 'critical',
    actorId,
    actorName,
    actorRole,
    targetType: 'user',
    targetId,
    description: `Role changed from ${target.role} to ${input.role} for ${target.email}`,
    metadata: { from: target.role, to: input.role },
  });

  return updated;
}

export async function setStatus(
  actorId: string,
  actorName: string,
  actorRole: Role,
  targetId: string,
  body: unknown,
): Promise<UserDoc> {
  const { isActive } = statusSchema.parse(body);
  const target = await userRepository.findByIdOrThrow(targetId, 'User');

  if (!isActive) await revokeAllForUser(targetId);

  const updated = await userRepository.setActive(targetId, isActive);

  await recordAudit({
    action: isActive ? 'user.activated' : 'user.deactivated',
    severity: isActive ? 'info' : 'warning',
    actorId,
    actorName,
    actorRole,
    targetType: 'user',
    targetId,
    description: `User ${isActive ? 'activated' : 'deactivated'}: ${target.email}`,
  });

  return updated;
}
