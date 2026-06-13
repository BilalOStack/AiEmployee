export interface HeadcountPoint {
  /** YYYY-MM */
  month: string;
  headcount: number;
  hires: number;
  exits: number;
}

export interface AttendanceTrendPoint {
  /** YYYY-MM-DD */
  date: string;
  present: number;
  late: number;
  absent: number;
  onLeave: number;
}

export interface LeaveDistributionPoint {
  type: string;
  count: number;
  days: number;
}

export interface DepartmentMetric {
  departmentId: string;
  departmentName: string;
  headcount: number;
  attendanceRate: number;
  pendingLeaves: number;
  expiringContracts: number;
}

export interface DashboardStats {
  totalEmployees: number;
  activeEmployees: number;
  presentToday: number;
  onLeaveToday: number;
  pendingLeaveRequests: number;
  contractsExpiringSoon: number;
  newHiresThisMonth: number;
  attendanceRateThisMonth: number;
}

export interface AnalyticsOverview {
  stats: DashboardStats;
  headcountTrend: HeadcountPoint[];
  attendanceTrend: AttendanceTrendPoint[];
  leaveDistribution: LeaveDistributionPoint[];
  departmentMetrics: DepartmentMetric[];
}
