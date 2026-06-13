import {
  COLLECTIONS,
  PERMISSIONS,
  roleHasPermission,
  type AccessTokenPayload,
  type AnalyticsOverview,
  type AttendanceDoc,
  type ContractDoc,
  type DashboardStats,
  type DepartmentDoc,
  type DepartmentMetric,
  type EmployeeDoc,
  type HeadcountPoint,
  type AttendanceTrendPoint,
  type LeaveDistributionPoint,
  type LeaveRequestDoc,
} from '@worksphere/shared';
import { BaseRepository } from '../../repositories/baseRepository.js';
import {
  lastNDays,
  lastNMonths,
  monthEnd,
  safeRate,
  workdaysElapsedInMonth,
} from './analytics.logic.js';

class EmployeeRepo extends BaseRepository<EmployeeDoc> {
  constructor() { super(COLLECTIONS.EMPLOYEES); }
  async findAll(): Promise<EmployeeDoc[]> { return this.runQuery(this.collection); }
  async findByManagerId(managerId: string): Promise<EmployeeDoc[]> {
    return this.runQuery(this.collection.where('managerId', '==', managerId));
  }
}
class AttendanceRepo extends BaseRepository<AttendanceDoc> {
  constructor() { super(COLLECTIONS.ATTENDANCE); }
  async findInRange(from: string, to: string): Promise<AttendanceDoc[]> {
    return this.runQuery(this.collection.where('date', '>=', from).where('date', '<=', to));
  }
  async findToday(date: string): Promise<AttendanceDoc[]> {
    return this.runQuery(this.collection.where('date', '==', date));
  }
}
class LeaveRepo extends BaseRepository<LeaveRequestDoc> {
  constructor() { super(COLLECTIONS.LEAVE_REQUESTS); }
  async findByYear(year: number): Promise<LeaveRequestDoc[]> {
    return this.runQuery(
      this.collection.where('startDate', '>=', `${year}-01-01`).where('startDate', '<=', `${year}-12-31`),
    );
  }
  async countPending(): Promise<number> {
    const snap = await this.collection.where('status', '==', 'pending').count().get();
    return snap.data().count;
  }
}
class ContractRepo extends BaseRepository<ContractDoc> {
  constructor() { super(COLLECTIONS.CONTRACTS); }
  async findExpiringSoon(): Promise<ContractDoc[]> {
    return this.runQuery(this.collection.where('status', '==', 'expiring_soon'));
  }
}
class DepartmentRepo extends BaseRepository<DepartmentDoc> {
  constructor() { super(COLLECTIONS.DEPARTMENTS); }
  async findAll(): Promise<DepartmentDoc[]> { return this.runQuery(this.collection); }
}

const empRepo = new EmployeeRepo();
const attRepo = new AttendanceRepo();
const leaveRepo = new LeaveRepo();
const contractRepo = new ContractRepo();
const deptRepo = new DepartmentRepo();

export async function getOverview(
  actor: AccessTokenPayload,
  params: { months?: number; departmentId?: string },
): Promise<AnalyticsOverview> {
  const months = Math.min(Math.max(params.months ?? 6, 1), 24);
  const now = new Date();
  const nowIso = now.toISOString();
  const todayYmd = now.toISOString().slice(0, 10);

  // Determine employee scope
  let allEmployees = await empRepo.findAll();
  if (!roleHasPermission(actor.role, PERMISSIONS.ANALYTICS_VIEW_ALL)) {
    const teamEmps = await empRepo.findByManagerId(actor.sub);
    const teamIds = new Set(teamEmps.map((e) => e.id));
    allEmployees = allEmployees.filter((e) => teamIds.has(e.id));
  } else if (params.departmentId) {
    allEmployees = allEmployees.filter((e) => e.departmentId === params.departmentId);
  }

  const empIds = new Set(allEmployees.map((e) => e.id));
  const activeEmps = allEmployees.filter((e) => e.status === 'active');

  // Today attendance
  const todayAtt = await attRepo.findToday(todayYmd);
  const todayFiltered = todayAtt.filter((a) => empIds.has(a.employeeId));
  const presentToday = todayFiltered.filter((a) => a.status === 'present' || a.status === 'late').length;
  const onLeaveToday = todayFiltered.filter((a) => a.status === 'on_leave').length;

  const pendingLeaveRequests = await leaveRepo.countPending();
  const expiringContracts = await contractRepo.findExpiringSoon();
  const contractsExpiringSoon = expiringContracts.length;

  const thisMonth = todayYmd.slice(0, 7);
  const newHiresThisMonth = allEmployees.filter(
    (e) => e.hireDate?.slice(0, 7) === thisMonth,
  ).length;

  // Attendance rate this month
  const monthStart = `${thisMonth}-01`;
  const monthAttDocs = await attRepo.findInRange(monthStart, todayYmd);
  const monthFiltered = monthAttDocs.filter((a) => empIds.has(a.employeeId));
  const presentDocs = monthFiltered.filter(
    (a) => a.status === 'present' || a.status === 'late' || a.status === 'half_day',
  ).length;
  const elapsedDays = workdaysElapsedInMonth(todayYmd);
  const attendanceRateThisMonth = safeRate(presentDocs, activeEmps.length * elapsedDays);

  const stats: DashboardStats = {
    totalEmployees: allEmployees.length,
    activeEmployees: activeEmps.length,
    presentToday,
    onLeaveToday,
    pendingLeaveRequests,
    contractsExpiringSoon,
    newHiresThisMonth,
    attendanceRateThisMonth,
  };

  // Headcount trend
  const monthKeys = lastNMonths(months, nowIso);
  const headcountTrend: HeadcountPoint[] = monthKeys.map((ym) => {
    const end = monthEnd(ym);
    const count = allEmployees.filter(
      (e) =>
        e.hireDate <= end &&
        (!e.terminationDate || e.terminationDate > end),
    ).length;
    const hires = allEmployees.filter((e) => e.hireDate?.slice(0, 7) === ym).length;
    const exits = allEmployees.filter((e) => e.terminationDate?.slice(0, 7) === ym).length;
    return { month: ym, headcount: count, hires, exits };
  });

  // Attendance trend (last 14 days)
  const dayKeys = lastNDays(14, nowIso);
  const attRangeFrom = dayKeys[0] ?? todayYmd;
  const attDocs = await attRepo.findInRange(attRangeFrom, todayYmd);
  const filteredAttDocs = attDocs.filter((a) => empIds.has(a.employeeId));

  const attendanceTrend: AttendanceTrendPoint[] = dayKeys.map((date) => {
    const dayDocs = filteredAttDocs.filter((a) => a.date === date);
    return {
      date,
      present: dayDocs.filter((a) => a.status === 'present').length,
      late: dayDocs.filter((a) => a.status === 'late').length,
      absent: dayDocs.filter((a) => a.status === 'absent').length,
      onLeave: dayDocs.filter((a) => a.status === 'on_leave').length,
    };
  });

  // Leave distribution (current year, approved only)
  const year = now.getFullYear();
  const leaveRequests = await leaveRepo.findByYear(year);
  const filteredLeave = leaveRequests.filter(
    (l) => l.status === 'approved' && empIds.has(l.employeeId),
  );
  const leaveByType = new Map<string, { count: number; days: number }>();
  for (const req of filteredLeave) {
    const entry = leaveByType.get(req.type) ?? { count: 0, days: 0 };
    leaveByType.set(req.type, { count: entry.count + 1, days: entry.days + req.days });
  }
  const leaveDistribution: LeaveDistributionPoint[] = [...leaveByType.entries()].map(
    ([type, { count, days }]) => ({ type, count, days }),
  );

  // Department metrics
  let departmentMetrics: DepartmentMetric[] = [];
  if (roleHasPermission(actor.role, PERMISSIONS.ANALYTICS_VIEW_ALL)) {
    const departments = await deptRepo.findAll();
    const trailing30From = lastNDays(30, nowIso)[0] ?? todayYmd;
    const trailing30Att = await attRepo.findInRange(trailing30From, todayYmd);
    const pendingLeaves = leaveRequests.filter((l) => l.status === 'pending');

    departmentMetrics = departments.map((dept) => {
      const deptEmps = allEmployees.filter((e) => e.departmentId === dept.id);
      const deptEmpIds = new Set(deptEmps.map((e) => e.id));
      const deptAtt = trailing30Att.filter((a) => deptEmpIds.has(a.employeeId));
      const presentCount = deptAtt.filter(
        (a) => a.status === 'present' || a.status === 'late',
      ).length;
      const attendanceRate = safeRate(presentCount, deptEmps.length * 22); // ~22 workdays/month
      return {
        departmentId: dept.id,
        departmentName: dept.name,
        headcount: deptEmps.length,
        attendanceRate,
        pendingLeaves: pendingLeaves.filter((l) => l.departmentId === dept.id).length,
        expiringContracts: expiringContracts.filter(
          (c) => deptEmpIds.has(c.employeeId),
        ).length,
      };
    });
  }

  return { stats, headcountTrend, attendanceTrend, leaveDistribution, departmentMetrics };
}
