import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NotificationDoc } from '@worksphere/shared';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-client';

export function useNotifications() {
  return useQuery({
    queryKey: queryKeys.notifications.list,
    queryFn: () => api.get<NotificationDoc[]>('/notifications'),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

export function useUnreadCount() {
  return useQuery({
    queryKey: queryKeys.notifications.unreadCount,
    queryFn: () => api.get<{ count: number }>('/notifications/unread-count'),
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
}

export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post(`/notifications/${id}/read`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.notifications.all }),
  });
}

export function useMarkAllRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post('/notifications/read-all', {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.notifications.all }),
  });
}

export function useRegisterFcmToken() {
  return useMutation({
    mutationFn: (data: { token: string; platform: 'web' | 'android' | 'ios' }) =>
      api.post('/notifications/tokens', data),
  });
}
