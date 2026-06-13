import { useQuery } from '@tanstack/react-query';
import type { AuditLogDoc } from '@worksphere/shared';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-client';

interface AuditListParams {
  action?: string;
  actorId?: string;
  severity?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

export function useAuditLogs(params: AuditListParams = {}) {
  return useQuery({
    queryKey: queryKeys.audit.list(params as Record<string, unknown>),
    queryFn: () =>
      api.getPaginated<AuditLogDoc[]>('/audit', params as Record<string, unknown>),
  });
}
