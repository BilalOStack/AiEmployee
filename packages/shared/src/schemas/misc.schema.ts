import { z } from 'zod';
import { AUDIT_ACTIONS } from '../types/audit.js';

export const aiChatSchema = z.object({
  conversationId: z.string().optional(),
  message: z.string().min(1, 'Message cannot be empty').max(4000),
});
export type AiChatInput = z.infer<typeof aiChatSchema>;

export const aiReportSchema = z.object({
  topic: z.enum(['attendance', 'leave', 'performance', 'contracts', 'workforce']),
  /** Optional natural-language refinement, e.g. "focus on engineering, last quarter". */
  query: z.string().max(1000).optional(),
});
export type AiReportInput = z.infer<typeof aiReportSchema>;

export const auditListQuerySchema = z.object({
  action: z.enum(AUDIT_ACTIONS).optional(),
  actorId: z.string().optional(),
  severity: z.enum(['info', 'warning', 'critical']).optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});
export type AuditListQuery = z.infer<typeof auditListQuerySchema>;

export const registerFcmTokenSchema = z.object({
  token: z.string().min(10),
  platform: z.enum(['web', 'android', 'ios']).default('web'),
});
export type RegisterFcmTokenInput = z.infer<typeof registerFcmTokenSchema>;

export const broadcastSchema = z.object({
  title: z.string().min(2).max(120),
  body: z.string().min(2).max(1000),
  /** Restrict to a department, or omit for company-wide. */
  departmentId: z.string().optional(),
});
export type BroadcastInput = z.infer<typeof broadcastSchema>;
