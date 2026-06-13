import {
  COLLECTIONS,
  type FcmTokenDoc,
  type NotificationDoc,
  type NotificationType,
} from '@worksphere/shared';
import { messaging } from '../config/firebase.js';
import { logger } from '../lib/logger.js';
import { BaseRepository } from '../repositories/baseRepository.js';

class NotificationRepository extends BaseRepository<NotificationDoc> {
  constructor() {
    super(COLLECTIONS.NOTIFICATIONS);
  }
}

class FcmTokenRepository extends BaseRepository<FcmTokenDoc> {
  constructor() {
    super(COLLECTIONS.FCM_TOKENS);
  }

  async findTokensForUser(userId: string): Promise<FcmTokenDoc[]> {
    return this.runQuery(this.collection.where('userId', '==', userId));
  }
}

export const notificationRepo = new NotificationRepository();
export const fcmTokenRepo = new FcmTokenRepository();

export interface NotifyOptions {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  link?: string;
  data?: Record<string, string>;
}

/**
 * Creates the in-app notification document (the web client subscribes to the
 * notifications collection via the Firebase SDK for real-time delivery) and
 * fans out an FCM push to the user's registered devices.
 */
export async function notify(options: NotifyOptions): Promise<NotificationDoc> {
  const doc = await notificationRepo.create({
    userId: options.userId,
    type: options.type,
    title: options.title,
    body: options.body,
    link: options.link ?? null,
    read: false,
    readAt: null,
    ...(options.data ? { data: options.data } : {}),
  });

  void pushToDevices(options).catch((err) =>
    logger.error('FCM push failed', { userId: options.userId, error: String(err) }),
  );

  return doc;
}

export async function notifyMany(userIds: string[], options: Omit<NotifyOptions, 'userId'>) {
  await Promise.allSettled(userIds.map((userId) => notify({ ...options, userId })));
}

async function pushToDevices(options: NotifyOptions): Promise<void> {
  const tokens = await fcmTokenRepo.findTokensForUser(options.userId);
  if (tokens.length === 0) return;

  const response = await messaging.sendEachForMulticast({
    tokens: tokens.map((t) => t.token),
    notification: { title: options.title, body: options.body },
    data: { ...(options.data ?? {}), ...(options.link ? { link: options.link } : {}) },
    webpush: options.link ? { fcmOptions: { link: options.link } } : undefined,
  });

  // Prune tokens Firebase reports as dead so we stop pushing to them.
  const dead: string[] = [];
  response.responses.forEach((r, i) => {
    const code = r.error?.code;
    if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-argument') {
      const t = tokens[i];
      if (t) dead.push(t.id);
    }
  });
  await Promise.allSettled(dead.map((id) => fcmTokenRepo.delete(id)));
}
