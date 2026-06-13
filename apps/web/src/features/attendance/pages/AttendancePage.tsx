import { useState } from 'react';
import { LogIn, LogOut, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { usePermissions } from '@/stores/auth-store';
import { PERMISSIONS } from '@worksphere/shared';
import type { AttendanceStatus } from '@worksphere/shared';
import { useAttendanceList, useAttendanceToday, useCheckIn, useCheckOut } from '../api';

const STATUS_BADGE: Record<AttendanceStatus, 'default' | 'secondary' | 'warning' | 'destructive'> = {
  present: 'default',
  late: 'warning',
  absent: 'destructive',
  half_day: 'warning',
  on_leave: 'secondary',
  holiday: 'secondary',
  weekend: 'secondary',
};

function formatTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export default function AttendancePage() {
  const { can } = usePermissions();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<AttendanceStatus | ''>('');
  const [page, setPage] = useState(1);

  const { data: todayRecord, isLoading: loadingToday } = useAttendanceToday();
  const { data: records, isLoading: loadingList } = useAttendanceList({
    status: (statusFilter as AttendanceStatus) || undefined,
    page,
    pageSize: 20,
  });

  const checkInMut = useCheckIn();
  const checkOutMut = useCheckOut();

  const handleCheckIn = async () => {
    await checkInMut.mutateAsync({});
    toast.success('Checked in successfully');
  };

  const handleCheckOut = async () => {
    await checkOutMut.mutateAsync({});
    toast.success('Checked out successfully');
  };

  const canCheckIn = !todayRecord?.checkInAt;
  const canCheckOut = !!todayRecord?.checkInAt && !todayRecord?.checkOutAt;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Attendance</h1>
        <p className="text-sm text-muted-foreground">Track daily attendance and work hours</p>
      </div>

      {/* Today's status */}
      <Card>
        <CardHeader><CardTitle className="text-base">Today</CardTitle></CardHeader>
        <CardContent>
          {loadingToday ? (
            <Skeleton className="h-16 w-full" />
          ) : (
            <div className="flex flex-wrap items-center gap-6">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Check-in</p>
                <p className="text-lg font-semibold">{formatTime(todayRecord?.checkInAt)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Check-out</p>
                <p className="text-lg font-semibold">{formatTime(todayRecord?.checkOutAt)}</p>
              </div>
              {(todayRecord?.workedMinutes ?? 0) > 0 && (
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Worked</p>
                  <p className="text-lg font-semibold">{formatDuration(todayRecord!.workedMinutes)}</p>
                </div>
              )}
              {todayRecord?.status && (
                <Badge variant={STATUS_BADGE[todayRecord.status]} className="capitalize self-end mb-0.5">
                  {todayRecord.status.replace('_', ' ')}
                </Badge>
              )}
              <div className="ml-auto flex gap-2">
                <Button
                  onClick={handleCheckIn}
                  disabled={!canCheckIn || checkInMut.isPending}
                  size="sm"
                >
                  <LogIn className="mr-1.5 h-4 w-4" />
                  Check in
                </Button>
                <Button
                  onClick={handleCheckOut}
                  disabled={!canCheckOut || checkOutMut.isPending}
                  variant="outline"
                  size="sm"
                >
                  <LogOut className="mr-1.5 h-4 w-4" />
                  Check out
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* List (HR/TL can see all) */}
      {(can(PERMISSIONS.ATTENDANCE_READ_TEAM) || can(PERMISSIONS.ATTENDANCE_READ_ALL)) && (
        <>
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input className="pl-9" placeholder="Search by employee…" value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
            </div>
            <Select value={statusFilter}
              onValueChange={(v) => { setStatusFilter(v === '__all' ? '' : v as AttendanceStatus); setPage(1); }}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all">All statuses</SelectItem>
                <SelectItem value="present">Present</SelectItem>
                <SelectItem value="late">Late</SelectItem>
                <SelectItem value="absent">Absent</SelectItem>
                <SelectItem value="on_leave">On leave</SelectItem>
                <SelectItem value="half_day">Half day</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-lg border bg-card">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">Employee</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">Date</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">Check in</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">Check out</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">Worked</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">Overtime</th>
                    <th className="px-4 py-3 text-left font-medium text-muted-foreground">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingList
                    ? Array.from({ length: 6 }).map((_, i) => (
                        <tr key={i} className="border-b">
                          {Array.from({ length: 7 }).map((__, j) => (
                            <td key={j} className="px-4 py-3"><Skeleton className="h-4 w-20" /></td>
                          ))}
                        </tr>
                      ))
                    : records?.items.map((rec) => (
                        <tr key={rec.id} className="border-b last:border-0 hover:bg-muted/30">
                          <td className="px-4 py-3 font-medium">{rec.employeeName}</td>
                          <td className="px-4 py-3 text-muted-foreground">{rec.date}</td>
                          <td className="px-4 py-3">{formatTime(rec.checkInAt)}</td>
                          <td className="px-4 py-3">{formatTime(rec.checkOutAt)}</td>
                          <td className="px-4 py-3">{rec.workedMinutes > 0 ? formatDuration(rec.workedMinutes) : '—'}</td>
                          <td className="px-4 py-3">
                            {rec.overtimeMinutes > 0 ? (
                              <span className="text-warning font-medium">{formatDuration(rec.overtimeMinutes)}</span>
                            ) : '—'}
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant={STATUS_BADGE[rec.status]} className="capitalize">
                              {rec.status.replace('_', ' ')}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>
            {records && records.meta.totalPages > 1 && (
              <div className="flex items-center justify-between border-t px-4 py-3">
                <p className="text-sm text-muted-foreground">Page {records.meta.page} of {records.meta.totalPages}</p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                  <Button variant="outline" size="sm" disabled={page >= records.meta.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
