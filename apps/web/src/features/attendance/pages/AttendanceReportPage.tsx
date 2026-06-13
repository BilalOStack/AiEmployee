import { useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useDepartments } from '@/features/employees/api';
import { useMonthlyReport } from '../api';

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function monthOptions(): { value: string; label: string }[] {
  const result = [];
  const now = new Date();
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const value = d.toISOString().slice(0, 7);
    const label = d.toLocaleDateString('default', { month: 'long', year: 'numeric' });
    result.push({ value, label });
  }
  return result;
}

export default function AttendanceReportPage() {
  const months = monthOptions();
  const [month, setMonth] = useState(months[0]!.value);
  const [deptFilter, setDeptFilter] = useState('');

  const { data: departments } = useDepartments();
  const { data: report, isLoading } = useMonthlyReport({
    month,
    departmentId: deptFilter || undefined,
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Monthly Report</h1>
          <p className="text-sm text-muted-foreground">Attendance summary by employee</p>
        </div>
        <Button variant="outline" size="sm">
          <Download className="mr-1.5 h-4 w-4" /> Export CSV
        </Button>
      </div>

      <div className="flex flex-wrap gap-3">
        <Select value={month} onValueChange={setMonth}>
          <SelectTrigger className="w-[200px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {months.map((m) => (
              <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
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

      <Card>
        <CardHeader><CardTitle className="text-base">Summary for {months.find((m) => m.value === month)?.label}</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40">
                  <th className="px-4 py-3 text-left font-medium text-muted-foreground">Employee</th>
                  <th className="px-4 py-3 text-right font-medium text-muted-foreground">Present</th>
                  <th className="px-4 py-3 text-right font-medium text-muted-foreground">Late</th>
                  <th className="px-4 py-3 text-right font-medium text-muted-foreground">Absent</th>
                  <th className="px-4 py-3 text-right font-medium text-muted-foreground">Leave</th>
                  <th className="px-4 py-3 text-right font-medium text-muted-foreground">Worked</th>
                  <th className="px-4 py-3 text-right font-medium text-muted-foreground">Overtime</th>
                  <th className="px-4 py-3 text-right font-medium text-muted-foreground">Rate</th>
                </tr>
              </thead>
              <tbody>
                {isLoading
                  ? Array.from({ length: 8 }).map((_, i) => (
                      <tr key={i} className="border-b">
                        {Array.from({ length: 8 }).map((__, j) => (
                          <td key={j} className="px-4 py-3"><Skeleton className="h-4 w-full" /></td>
                        ))}
                      </tr>
                    ))
                  : report?.map((row) => (
                      <tr key={row.employeeId} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="px-4 py-3 font-medium">{row.employeeId}</td>
                        <td className="px-4 py-3 text-right">{row.presentDays}</td>
                        <td className="px-4 py-3 text-right">
                          <span className={row.lateDays > 0 ? 'text-warning font-medium' : ''}>{row.lateDays}</span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className={row.absentDays > 0 ? 'text-destructive font-medium' : ''}>{row.absentDays}</span>
                        </td>
                        <td className="px-4 py-3 text-right">{row.leaveDays}</td>
                        <td className="px-4 py-3 text-right">{formatDuration(row.totalWorkedMinutes)}</td>
                        <td className="px-4 py-3 text-right text-muted-foreground">
                          {row.totalOvertimeMinutes > 0 ? formatDuration(row.totalOvertimeMinutes) : '—'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className={row.attendanceRate < 80 ? 'font-semibold text-destructive' : 'font-semibold'}>
                            {row.attendanceRate.toFixed(0)}%
                          </span>
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
