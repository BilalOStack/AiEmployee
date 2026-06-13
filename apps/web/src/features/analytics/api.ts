import { useQuery } from '@tanstack/react-query';
import type { AnalyticsOverview } from '@worksphere/shared';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-client';

export function useAnalyticsOverview(params: { months?: number; departmentId?: string } = {}) {
  return useQuery({
    queryKey: queryKeys.analytics.overview(params as Record<string, unknown>),
    queryFn: () =>
      api.get<AnalyticsOverview>('/analytics/overview', params as Record<string, unknown>),
    staleTime: 5 * 60_000,
  });
}
