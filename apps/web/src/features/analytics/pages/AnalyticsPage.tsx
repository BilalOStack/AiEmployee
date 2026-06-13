import { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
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
import { useAnalyticsOverview } from '../api';

const COLORS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
];

const TOOLTIP_STYLE = {
  fontSize: 12,
  background: 'hsl(var(--popover))',
  border: '1px solid hsl(var(--border))',
  borderRadius: 6,
};

export default function AnalyticsPage() {
  const [months, setMonths] = useState('6');
  const [deptFilter, setDeptFilter] = useState('');

  const { data: departments } = useDepartments();
  const { data, isLoading } = useAnalyticsOverview({
    months: Number(months),
    departmentId: deptFilter || undefined,
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Analytics</h1>
          <p className="text-sm text-muted-foreground">Workforce insights and trends</p>
        </div>
        <div className="flex gap-3">
          <Select value={months} onValueChange={setMonths}>
            <SelectTrigger className="w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="3">Last 3 months</SelectItem>
              <SelectItem value="6">Last 6 months</SelectItem>
              <SelectItem value="12">Last 12 months</SelectItem>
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
      </div>

      {/* KPI row */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)}
        </div>
      ) : data?.stats && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Total Employees', value: data.stats.totalEmployees, sub: `${data.stats.activeEmployees} active` },
            { label: 'Present Today', value: data.stats.presentToday, sub: `${data.stats.onLeaveToday} on leave` },
            { label: 'Attendance Rate', value: `${(data.stats.attendanceRateThisMonth * 100).toFixed(1)}%`, sub: 'This month' },
            { label: 'New Hires', value: data.stats.newHiresThisMonth, sub: 'This month' },
          ].map((kpi) => (
            <Card key={kpi.label}>
              <CardContent className="pt-5 pb-5">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{kpi.label}</p>
                <p className="mt-1 text-3xl font-bold">{kpi.value}</p>
                <p className="text-xs text-muted-foreground">{kpi.sub}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Charts row 1 */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Headcount Trend</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-56 w-full" /> : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={data?.headcountTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="headcount" fill={COLORS[0]} name="Headcount" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="hires" fill={COLORS[1]} name="Hires" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="exits" fill={COLORS[4]} name="Exits" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Attendance Trend — Last 14 days</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-56 w-full" /> : (
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={data?.attendanceTrend}>
                  <defs>
                    {['present', 'late', 'absent'].map((key, i) => (
                      <linearGradient key={key} id={`grad-${key}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={COLORS[i]} stopOpacity={0.12} />
                        <stop offset="95%" stopColor={COLORS[i]} stopOpacity={0} />
                      </linearGradient>
                    ))}
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(d: string) => d.slice(5)} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area dataKey="present" stroke={COLORS[0]} fill="url(#grad-present)" name="Present" />
                  <Area dataKey="late" stroke={COLORS[2]} fill="url(#grad-late)" name="Late" strokeDasharray="4 2" />
                  <Area dataKey="absent" stroke={COLORS[4]} fill="url(#grad-absent)" name="Absent" strokeDasharray="4 2" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts row 2 */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Leave Distribution — This year</CardTitle></CardHeader>
          <CardContent>
            {isLoading ? <Skeleton className="h-56 w-full" /> : (
              <div className="flex items-center gap-6">
                <ResponsiveContainer width="55%" height={200}>
                  <PieChart>
                    <Pie data={data?.leaveDistribution} dataKey="days" nameKey="type" cx="50%" cy="50%"
                      innerRadius={54} outerRadius={82} paddingAngle={2}>
                      {data?.leaveDistribution.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-2 text-sm flex-1">
                  {data?.leaveDistribution.map((item, i) => (
                    <div key={item.type} className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                      <span className="capitalize text-muted-foreground flex-1">{item.type}</span>
                      <span className="font-medium">{item.days}d</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Department table */}
        {(data?.departmentMetrics?.length ?? 0) > 0 && (
          <Card>
            <CardHeader><CardTitle className="text-base">Department Overview</CardTitle></CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground text-xs">
                      <th className="pb-2 font-medium">Dept</th>
                      <th className="pb-2 font-medium text-right">HC</th>
                      <th className="pb-2 font-medium text-right">Att%</th>
                      <th className="pb-2 font-medium text-right">Pending</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data!.departmentMetrics.map((dept) => (
                      <tr key={dept.departmentId} className="border-b last:border-0">
                        <td className="py-2 font-medium">{dept.departmentName}</td>
                        <td className="py-2 text-right text-muted-foreground">{dept.headcount}</td>
                        <td className="py-2 text-right">{(dept.attendanceRate * 100).toFixed(0)}%</td>
                        <td className="py-2 text-right text-muted-foreground">{dept.pendingLeaves}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
