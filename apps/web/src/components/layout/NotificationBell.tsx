import { Bell } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-client';
import { Button } from '@/components/ui/button';

/** Topbar bell with a polled unread badge; clicking it opens the notifications page. */
export function NotificationBell() {
  const navigate = useNavigate();

  const { data } = useQuery({
    queryKey: queryKeys.notifications.unreadCount,
    queryFn: () => api.get<{ count: number }>('/notifications/unread-count'),
    refetchInterval: 30_000,
  });

  const count = data?.count ?? 0;

  return (
    <Button
      variant="ghost"
      size="icon"
      className="relative"
      aria-label={count > 0 ? `Notifications (${count} unread)` : 'Notifications'}
      onClick={() => navigate('/notifications')}
    >
      <Bell aria-hidden="true" />
      {count > 0 ? (
        <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-none tabular-nums text-destructive-foreground">
          {count > 9 ? '9+' : count}
        </span>
      ) : null}
    </Button>
  );
}
