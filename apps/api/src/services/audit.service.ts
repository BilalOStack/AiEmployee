import type { Request } from 'express';
import {
  COLLECTIONS,
  type AuditAction,
  type AuditLogDoc,
  type AuditSeverity,
  type Role,
} from '@worksphere/shared';
import { BaseRepository } from '../repositories/baseRepository.js';
import { logger } from '../lib/logger.js';

class AuditRepository extends BaseRepository<AuditLogDoc> {
  constructor() {
    super(COLLECTIONS.AUDIT_LOGS);
  }
}

const repo = new AuditRepository();

export interface AuditEntry {
  action: AuditAction;
  severity?: AuditSeverity;
  actorId: string;
  actorName: string;
  actorRole: Role | 'system';
  targetType?: string;
  targetId?: string;
  description: string;
  metadata?: Record<string, unknown>;
  req?: Request;
}

/**
 * Append-only audit trail. Failures are logged but never break the
 * business operation that triggered them.
 */
export async function recordAudit(entry: AuditEntry): Promise<void> {
  try {
    await repo.create({
      action: entry.action,
      severity: entry.severity ?? 'info',
      actorId: entry.actorId,
      actorName: entry.actorName,
      actorRole: entry.actorRole,
      targetType: entry.targetType ?? null,
      targetId: entry.targetId ?? null,
      description: entry.description,
      ip: entry.req?.ip ?? null,
      userAgent: entry.req?.headers['user-agent'] ?? null,
      ...(entry.metadata ? { metadata: entry.metadata } : {}),
    });
  } catch (err) {
    logger.error('Failed to write audit log', {
      action: entry.action,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

/** Convenience for scheduler/cron actions. */
export function recordSystemAudit(
  action: AuditAction,
  description: string,
  metadata?: Record<string, unknown>,
): Promise<void> {
  return recordAudit({
    action,
    actorId: 'system',
    actorName: 'System',
    actorRole: 'system',
    description,
    metadata,
  });
}
