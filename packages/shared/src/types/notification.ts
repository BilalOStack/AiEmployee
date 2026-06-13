import type { BaseDocument, ISODateString } from './common.js';

export const NOTIFICATION_TYPES = [
  'leave_requested',
  'leave_approved',
  'leave_rejected',
  'contract_expiring',
  'contract_expired',
  'attendance_reminder',
  'attendance_missed_checkout',
  'employee_onboarded',
  'document_uploaded',
  'role_changed',
  'announcement',
  'system',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/** Firestore `notifications` document — one per recipient. */
export interface NotificationDoc extends BaseDocument {
  /** users/{id} of the recipient. */
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  /** In-app route to open when clicked, e.g. /leave/abc123. */
  link: string | null;
  read: boolean;
  readAt: ISODateString | null;
  /** Structured payload for the client (ids, counts...). */
  data?: Record<string, string>;
}

/** Firestore `fcmTokens` document. Doc id = token hash. */
export interface FcmTokenDoc extends BaseDocument {
  userId: string;
  token: string;
  platform: 'web' | 'android' | 'ios';
  lastSeenAt: ISODateString;
}
