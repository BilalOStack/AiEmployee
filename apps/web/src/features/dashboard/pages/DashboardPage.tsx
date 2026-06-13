import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  Clock,
  TrendingUp,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { usePermissions } from '@/stores/auth-store';
import { PERMISSIONS } from '@worksphere/shared';
import { useDashboardOverview } from '../api';

const CHART_COLORS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
];

function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  loading,
}: {
  title: string;
  value?: number | string;
  subtitle?: string;
  icon: React.ElementType;
  loading?: boolean;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-muted">
          <Icon className="h-4 w-4 text-muted-foreground" />
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <>
            <p className="text-2xl font-bold">{value ?? '—'}</p>
            {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const { can } = usePermissions();
  const { data, isLoading } = useDashboardOverview();
  const stats = data?.stats;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Overview of your workforce</p>
      </div>

      {/* KPI row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Employees"
          value={stats?.totalEmployees}
          subtitle={`${stats?.activeEmployees ?? '—'} active`}
          icon={Users}
          loading={isLoading}
        />
        <StatCard
          title="Present Today"
          value={stats?.presentToday}
          subtitle={`${stats?.onLeaveToday ?? '—'} on leave`}
          icon={UserCheck}
          loading={isLoading}
        />
        <StatCard
          title="Attendance Rate"
          value={stats ? `${(stats.attendanceRateThisMonth * 100).toFixed(1)}%` : undefined}
          subtitle="This month"
          icon={TrendingUp}
          loading={isLoading}
        />
        <StatCard
          title="New Hires"
          value={stats?.newHiresThisMonth}
          subtitle="This month"
          icon={UserMinus}
          loading={isLoading}
        />
      </div>

      {/* Alerts row */}
      {(stats?.pendingLeaveRequests || 0) + (stats?.contractsExpiringSoon || 0) > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {(stats?.pendingLeaveRequests ?? 0) > 0 && (
            <Card className="border-warning/40 bg-warning/5">
              <CardContent className="flex items-center gap-3 pt-4 pb-4">
                <Clock className="h-5 w-5 shrink-0 text-warning" />
                <div>
                  <p className="font-medium text-sm">{stats!.pendingLeaveRequests} pending leave requests</p>
                  <p className="text-xs text-muted-foreground">Require your approval</p>
                </div>
              </CardContent>
            </Card>
          )}
          {(stats?.contractsExpiringSoon ?? 0) > 0 && (
            <Card className="border-destructive/40 bg-destructive/5">
              <CardContent className="flex items-center gap-3 pt-4 pb-4">
                <AlertCircle className="h-5 w-5 shrink-0 text-destructive" />
                <div>
                  <p className="font-medium text-sm">{stats!.contractsExpiringSoon} contracts expiring soon</p>
                  <p className="text-xs text-muted-foreground">Review before they lapse</p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Charts row */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Attendance trend */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Attendance — Last 14 days</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-48 w-full" />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={data?.attendanceTrend}>
                  <defs>
                    <linearGradient id="present-grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={CHART_COLORS[0]} stopOpacity={0.15} />
                      <stop offset="95%" stopColor={CHART_COLORS[0]} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(d: string) => d.slice(5)} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip contentStyle={{ fontSize: 12, background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))' }} />
                  <Area dataKey="present" stroke={CHART_COLORS[0]} fill="url(#present-grad)" name="Present" />
                  <Area dataKey="late" stroke={CHART_COLORS[2]} fill="transparent" name="Late" strokeDasharray="4 2" />
                  <Area dataKey="absent" stroke={CHART_COLORS[4]} fill="transparent" name="Absent" strokeDasharray="4 2" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Leave distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Leave Distribution — This year</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-48 w-full" />
            ) : (
              <div className="flex items-center gap-6">
                <ResponsiveContainer width="50%" height={200}>
                  <PieChart>
                    <Pie
                      data={data?.leaveDistribution}
                      dataKey="days"
                      nameKey="type"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={80}
                      paddingAngle={2}
                    >
                      {data?.leaveDistribution.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ fontSize: 12, background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))' }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-2 text-sm">
                  {data?.leaveDistribution.map((item, i) => (
                    <div key={item.type} className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                      <span className="capitalize text-muted-foreground">{item.type.replace('_', ' ')}</span>
                      <span className="ml-auto font-medium">{item.days}d</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Headcount trend (HR+ only) */}
      {can(PERMISSIONS.ANALYTICS_VIEW_ALL) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Headcount Trend</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-48 w-full" />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={data?.headcountTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip contentStyle={{ fontSize: 12, background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))' }} />
                  <Bar dataKey="headcount" fill={CHART_COLORS[0]} name="Headcount" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="hires" fill={CHART_COLORS[1]} name="Hires" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="exits" fill={CHART_COLORS[4]} name="Exits" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      )}

      {/* Department table (HR+ only) */}
      {can(PERMISSIONS.ANALYTICS_VIEW_ALL) && (data?.departmentMetrics?.length ?? 0) > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Department Overview</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="pb-2 font-medium">Department</th>
                    <th className="pb-2 font-medium text-right">Headcount</th>
                    <th className="pb-2 font-medium text-right">Attendance</th>
                    <th className="pb-2 font-medium text-right">Pending Leave</th>
                    <th className="pb-2 font-medium text-right">Expiring Contracts</th>
                  </tr>
                </thead>
                <tbody>
                  {data!.departmentMetrics.map((dept) => (
                    <tr key={dept.departmentId} className="border-b last:border-0">
                      <td className="py-2.5 font-medium">{dept.departmentName}</td>
                      <td className="py-2.5 text-right">{dept.headcount}</td>
                      <td className="py-2.5 text-right">{(dept.attendanceRate * 100).toFixed(0)}%</td>
                      <td className="py-2.5 text-right">{dept.pendingLeaves}</td>
                      <td className="py-2.5 text-right">
                        <span className={dept.expiringContracts > 0 ? 'font-semibold text-destructive' : ''}>
                          {dept.expiringContracts}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
