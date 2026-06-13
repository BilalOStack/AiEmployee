import type { Role } from '../constants/roles.js';
import type { BaseDocument } from './common.js';

export const AUDIT_ACTIONS = [
  // auth
  'auth.login',
  'auth.login_failed',
  'auth.logout',
  'auth.register',
  'auth.password_reset_requested',
  'auth.token_refreshed',
  'auth.email_verified',
  // employees
  'employee.created',
  'employee.updated',
  'employee.salary_updated',
  'employee.deleted',
  'employee.document_uploaded',
  'employee.document_deleted',
  // departments
  'department.created',
  'department.updated',
  'department.deleted',
  // attendance
  'attendance.check_in',
  'attendance.check_out',
  'attendance.adjusted',
  // leave
  'leave.requested',
  'leave.approved',
  'leave.rejected',
  'leave.cancelled',
  'leave.balance_adjusted',
  // contracts
  'contract.created',
  'contract.updated',
  'contract.renewed',
  'contract.terminated',
  'contract.deleted',
  // ai
  'ai.chat',
  'ai.report_generated',
  // admin
  'user.role_changed',
  'user.deactivated',
  'user.activated',
  'settings.updated',
  'notification.broadcast',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export type AuditSeverity = 'info' | 'warning' | 'critical';

/** Firestore `auditLogs` document — append-only. */
export interface AuditLogDoc extends BaseDocument {
  action: AuditAction;
  severity: AuditSeverity;
  /** users/{id} of the actor; 'system' for scheduler jobs. */
  actorId: string;
  actorName: string;
  actorRole: Role | 'system';
  /** Entity acted upon. */
  targetType: string | null;
  targetId: string | null;
  description: string;
  ip: string | null;
  userAgent: string | null;
  metadata?: Record<string, unknown>;
}
