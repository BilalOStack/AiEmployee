import { Bell, BellOff, CheckCheck, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useMarkAllRead, useMarkRead, useNotifications } from '../api';

const TYPE_ICONS: Record<string, string> = {
  leave_requested: '📋',
  leave_approved: '✅',
  leave_rejected: '❌',
  contract_expiring: '⚠️',
  contract_expired: '🔴',
  attendance_reminder: '⏰',
  attendance_missed_checkout: '🕐',
  employee_onboarded: '🎉',
  document_uploaded: '📄',
  role_changed: '🔑',
  announcement: '📢',
  system: '⚙️',
};

export default function NotificationsPage() {
  const { data: notifications, isLoading } = useNotifications();
  const markRead = useMarkRead();
  const markAllRead = useMarkAllRead();

  const unreadCount = notifications?.filter((n) => !n.read).length ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
          <p className="text-sm text-muted-foreground">
            {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
          </p>
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={() => markAllRead.mutate()}>
            <CheckCheck className="mr-1.5 h-4 w-4" />
            Mark all read
          </Button>
        )}
      </div>

      <div className="rounded-lg border bg-card divide-y">
        {isLoading
          ? Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex gap-3 p-4">
                <Skeleton className="h-8 w-8 rounded-full" />
                <div className="space-y-1.5 flex-1">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-64" />
                </div>
              </div>
            ))
          : !notifications?.length
          ? (
            <div className="flex flex-col items-center gap-3 py-16">
              <BellOff className="h-10 w-10 text-muted-foreground/40" />
              <p className="text-muted-foreground text-sm">No notifications yet</p>
            </div>
          )
          : notifications.map((n) => (
              <div
                key={n.id}
                className={`flex items-start gap-3 p-4 transition-colors ${
                  !n.read ? 'bg-primary/5 hover:bg-primary/8' : 'hover:bg-muted/30'
                }`}
                onClick={() => !n.read && markRead.mutate(n.id)}
                role="button"
                tabIndex={0}
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-base">
                  {TYPE_ICONS[n.type] ?? <Bell className="h-4 w-4" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className={`text-sm ${!n.read ? 'font-semibold' : 'font-medium'}`}>{n.title}</p>
                    <div className="flex items-center gap-2 shrink-0">
                      {!n.read && (
                        <span className="h-2 w-2 rounded-full bg-primary" />
                      )}
                      <span className="text-xs text-muted-foreground">
                        {new Date(n.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">{n.body}</p>
                  {n.link && (
                    <Link
                      to={n.link}
                      className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <ExternalLink className="h-3 w-3" /> View details
                    </Link>
                  )}
                </div>
              </div>
            ))}
      </div>
    </div>
  );
}
