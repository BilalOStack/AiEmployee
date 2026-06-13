import { useQuery } from '@tanstack/react-query';
import type { AnalyticsOverview } from '@worksphere/shared';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-client';

export function useDashboardOverview() {
  return useQuery({
    queryKey: queryKeys.analytics.overview(),
    queryFn: () => api.get<AnalyticsOverview>('/analytics/overview'),
    staleTime: 5 * 60_000,
  });
}
