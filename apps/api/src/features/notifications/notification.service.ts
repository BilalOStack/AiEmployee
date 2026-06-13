import { createHash } from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import {
  COLLECTIONS,
  type BroadcastInput,
  type NotificationDoc,
  type RegisterFcmTokenInput,
  type PaginationMeta,
  type AccessTokenPayload,
} from '@worksphere/shared';
import { firestore } from '../../config/firebase.js';
import { ForbiddenError, NotFoundError } from '../../lib/errors.js';
import { recordAudit } from '../../services/audit.service.js';
import { notifyMany, notificationRepo, fcmTokenRepo } from '../../services/notification.service.js';
import { BaseRepository } from '../../repositories/baseRepository.js';
import type { EmployeeDoc, UserDoc } from '@worksphere/shared';

class NotificationQueryRepository extends BaseRepository<NotificationDoc> {
  constructor() { super(COLLECTIONS.NOTIFICATIONS); }

  async listForUser(
    userId: string,
    params: { page: number; pageSize: number; unreadOnly?: boolean },
  ): Promise<{ items: NotificationDoc[]; total: number }> {
    let q = this.collection.where('userId', '==', userId);
    if (params.unreadOnly) q = q.where('read', '==', false);
    q = q.orderBy('createdAt', 'desc');
    return this.paginate(q, params.page, params.pageSize);
  }

  async unreadCount(userId: string): Promise<number> {
    const snap = await this.collection
      .where('userId', '==', userId)
      .where('read', '==', false)
      .count()
      .get();
    return snap.data().count;
  }

  async markRead(id: string): Promise<NotificationDoc> {
    return this.update(id, { read: true, readAt: new Date().toISOString() });
  }

  async markAllRead(userId: string): Promise<void> {
    const snap = await this.collection
      .where('userId', '==', userId)
      .where('read', '==', false)
      .get();
    const BATCH = 400;
    for (let i = 0; i < snap.docs.length; i += BATCH) {
      const batch = firestore.batch();
      for (const doc of snap.docs.slice(i, i + BATCH)) {
        batch.update(doc.ref, { read: true, readAt: new Date().toISOString(), updatedAt: FieldValue.serverTimestamp() });
      }
      await batch.commit();
    }
  }
}

class EmployeeLookup extends BaseRepository<EmployeeDoc> {
  constructor() { super(COLLECTIONS.EMPLOYEES); }
  async findByDepartment(departmentId: string): Promise<EmployeeDoc[]> {
    return this.runQuery(this.collection.where('departmentId', '==', departmentId).where('status', '==', 'active'));
  }
}
class UserLookup extends BaseRepository<UserDoc> {
  constructor() { super(COLLECTIONS.USERS); }
  async findAllActive(): Promise<UserDoc[]> {
    return this.runQuery(this.collection.where('isActive', '==', true));
  }
}

const notifQRepo = new NotificationQueryRepository();
const employeeLookup = new EmployeeLookup();
const userLookup = new UserLookup();

export async function listNotifications(
  userId: string,
  params: { page?: number; pageSize?: number; unreadOnly?: boolean },
): Promise<{ items: NotificationDoc[]; meta: PaginationMeta }> {
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 20;
  const result = await notifQRepo.listForUser(userId, { page, pageSize, unreadOnly: params.unreadOnly });
  return {
    items: result.items,
    meta: {
      total: result.total,
      page,
      pageSize,
      totalPages: Math.ceil(result.total / pageSize),
    },
  };
}

export async function getUnreadCount(userId: string): Promise<number> {
  return notifQRepo.unreadCount(userId);
}

export async function markRead(id: string, userId: string): Promise<NotificationDoc> {
  const notif = await notifQRepo.findByIdOrThrow(id, 'Notification');
  if (notif.userId !== userId) throw new ForbiddenError();
  return notifQRepo.markRead(id);
}

export async function markAllRead(userId: string): Promise<void> {
  await notifQRepo.markAllRead(userId);
}

export async function registerToken(userId: string, input: RegisterFcmTokenInput): Promise<void> {
  const tokenHash = createHash('sha256').update(input.token).digest('hex');
  const now = new Date().toISOString();
  await firestore.collection(COLLECTIONS.FCM_TOKENS).doc(tokenHash).set(
    {
      userId,
      token: input.token,
      platform: input.platform,
      lastSeenAt: now,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
  // Ensure createdAt is set on first write
  const ref = firestore.collection(COLLECTIONS.FCM_TOKENS).doc(tokenHash);
  const snap = await ref.get();
  if (!snap.data()?.['createdAt']) {
    await ref.update({ createdAt: FieldValue.serverTimestamp() });
  }
}

export async function broadcast(
  input: BroadcastInput,
  actor: AccessTokenPayload,
): Promise<{ delivered: number }> {
  let recipients: string[];

  if (input.departmentId) {
    const employees = await employeeLookup.findByDepartment(input.departmentId);
    recipients = employees.map((e) => e.userId).filter((id): id is string => !!id);
  } else {
    const users = await userLookup.findAllActive();
    recipients = users.map((u) => u.id);
  }

  await notifyMany(recipients, {
    type: 'announcement',
    title: input.title,
    body: input.body,
  });

  await recordAudit({
    action: 'notification.broadcast',
    actorId: actor.sub,
    actorName: actor.email,
    actorRole: actor.role,
    description: `Broadcast to ${recipients.length} users: "${input.title}"`,
    metadata: { departmentId: input.departmentId, delivered: recipients.length },
  });

  return { delivered: recipients.length };
}
