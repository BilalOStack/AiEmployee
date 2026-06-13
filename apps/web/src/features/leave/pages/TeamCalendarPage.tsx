import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useDepartments } from '@/features/employees/api';
import { useTeamCalendar } from '../api';

const TYPE_COLORS: Record<string, string> = {
  annual: 'bg-primary/20 text-primary border-primary/30',
  sick: 'bg-destructive/20 text-destructive border-destructive/30',
  unpaid: 'bg-muted text-muted-foreground',
  maternity: 'bg-pink-500/20 text-pink-700 border-pink-300',
  paternity: 'bg-blue-500/20 text-blue-700 border-blue-300',
  bereavement: 'bg-yellow-500/20 text-yellow-700 border-yellow-300',
  other: 'bg-muted text-muted-foreground',
};

function monthLabel(ym: string): string {
  const [y, m] = ym.split('-');
  return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString('default', {
    month: 'long',
    year: 'numeric',
  });
}

function daysInMonth(ym: string): number {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y!, m!, 0).getDate();
}

function prevMonth(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y!, m! - 2, 1);
  return d.toISOString().slice(0, 7);
}

function nextMonth(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y!, m!, 1);
  return d.toISOString().slice(0, 7);
}

export default function TeamCalendarPage() {
  const today = new Date().toISOString().slice(0, 7);
  const [month, setMonth] = useState(today);
  const [deptFilter, setDeptFilter] = useState('');

  const { data: departments } = useDepartments();
  const { data: entries, isLoading } = useTeamCalendar(month, deptFilter || undefined);

  const days = daysInMonth(month);
  const [year, mon] = month.split('-');
  const dayNumbers = Array.from({ length: days }, (_, i) => i + 1);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Team Calendar</h1>
        <Select value={deptFilter} onValueChange={(v) => setDeptFilter(v === '__all' ? '' : v)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="All departments" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all">All departments</SelectItem>
            {departments?.map((d) => (
              <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Month nav */}
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" onClick={() => setMonth(prevMonth(month))}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <h2 className="min-w-[160px] text-center font-semibold">{monthLabel(month)}</h2>
        <Button variant="outline" size="icon" onClick={() => setMonth(nextMonth(month))}>
          <ChevronRight className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setMonth(today)}>
          Today
        </Button>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-2">
        {Object.entries(TYPE_COLORS).map(([type, cls]) => (
          <span key={type} className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs capitalize ${cls}`}>{type}</span>
        ))}
      </div>

      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-lg" />
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-muted/40">
                <th className="border-r px-3 py-2 text-left font-medium text-muted-foreground w-36">Employee</th>
                {dayNumbers.map((d) => (
                  <th key={d} className="min-w-[32px] border-r px-1 py-2 text-center font-medium text-muted-foreground last:border-r-0">
                    {d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {/* Group by employee */}
              {Array.from(new Map(entries?.map((e) => [e.employeeId, e.employeeName]))).map(([empId, empName]) => {
                const empEntries = entries?.filter((e) => e.employeeId === empId) ?? [];
                return (
                  <tr key={empId} className="border-t hover:bg-muted/20">
                    <td className="border-r px-3 py-1.5 font-medium">{empName}</td>
                    {dayNumbers.map((d) => {
                      const date = `${year}-${mon}-${String(d).padStart(2, '0')}`;
                      const entry = empEntries.find((e) => e.startDate <= date && e.endDate >= date);
                      return (
                        <td key={d} className="border-r px-0.5 py-0.5 last:border-r-0">
                          {entry && (
                            <div className={`rounded text-center py-0.5 capitalize ${TYPE_COLORS[entry.type] ?? ''}`} title={`${entry.type} leave`}>
                              ·
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
              {(!entries || entries.length === 0) && (
                <tr>
                  <td colSpan={days + 1} className="py-10 text-center text-muted-foreground">
                    No leave entries for this month.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* List below calendar */}
      {(entries?.length ?? 0) > 0 && (
        <div className="space-y-2">
          <h3 className="font-semibold text-sm">Leave entries</h3>
          <div className="divide-y rounded-lg border bg-card">
            {entries?.filter((e) => e.status === 'approved' || e.status === 'pending').map((entry) => (
              <div key={entry.leaveId} className="flex items-center justify-between px-4 py-2.5">
                <div>
                  <p className="font-medium text-sm">{entry.employeeName}</p>
                  <p className="text-xs text-muted-foreground capitalize">{entry.type} · {entry.startDate} – {entry.endDate}</p>
                </div>
                <Badge variant={entry.status === 'approved' ? 'default' : 'warning'} className="capitalize text-xs">
                  {entry.status}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
