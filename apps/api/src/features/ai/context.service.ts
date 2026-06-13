import {
  COLLECTIONS,
  PERMISSIONS,
  ROLES,
  roleHasPermission,
  type AccessTokenPayload,
  type AttendanceDoc,
  type ContractDoc,
  type DepartmentDoc,
  type EmployeeDoc,
  type LeaveRequestDoc,
} from '@worksphere/shared';
import { BaseRepository } from '../../repositories/baseRepository.js';

class EmployeeRepo extends BaseRepository<EmployeeDoc> {
  constructor() { super(COLLECTIONS.EMPLOYEES); }
  override async findById(id: string) { return super.findById(id); }
  async findByUserId(userId: string): Promise<EmployeeDoc | null> {
    const r = await this.runQuery(this.collection.where('userId', '==', userId).limit(1));
    return r[0] ?? null;
  }
  async findByManagerId(id: string): Promise<EmployeeDoc[]> {
    return this.runQuery(this.collection.where('managerId', '==', id).where('status', '==', 'active'));
  }
  async findAll(): Promise<EmployeeDoc[]> { return this.runQuery(this.collection); }
}
class AttendanceRepo extends BaseRepository<AttendanceDoc> {
  constructor() { super(COLLECTIONS.ATTENDANCE); }
  async findRecent(employeeId: string, from: string): Promise<AttendanceDoc[]> {
    return this.runQuery(this.collection.where('employeeId', '==', employeeId).where('date', '>=', from).orderBy('date', 'desc').limit(14));
  }
  async findToday(date: string): Promise<AttendanceDoc[]> {
    return this.runQuery(this.collection.where('date', '==', date).limit(200));
  }
}
class LeaveRepo extends BaseRepository<LeaveRequestDoc> {
  constructor() { super(COLLECTIONS.LEAVE_REQUESTS); }
  async findForEmployee(employeeId: string): Promise<LeaveRequestDoc[]> {
    return this.runQuery(this.collection.where('employeeId', '==', employeeId).orderBy('createdAt', 'desc').limit(10));
  }
  async findPending(): Promise<LeaveRequestDoc[]> {
    return this.runQuery(this.collection.where('status', '==', 'pending').limit(50));
  }
}
class ContractRepo extends BaseRepository<ContractDoc> {
  constructor() { super(COLLECTIONS.CONTRACTS); }
  async findForEmployee(employeeId: string): Promise<ContractDoc[]> {
    return this.runQuery(this.collection.where('employeeId', '==', employeeId).orderBy('createdAt', 'desc').limit(3));
  }
  async findExpiringSoon(): Promise<ContractDoc[]> {
    return this.runQuery(this.collection.where('status', 'in', ['expiring_soon', 'expired']).limit(20));
  }
}
class DeptRepo extends BaseRepository<DepartmentDoc> {
  constructor() { super(COLLECTIONS.DEPARTMENTS); }
  async findAll(): Promise<DepartmentDoc[]> { return this.runQuery(this.collection); }
}

const empRepo = new EmployeeRepo();
const attRepo = new AttendanceRepo();
const leaveRepo = new LeaveRepo();
const contractRepo = new ContractRepo();
const deptRepo = new DeptRepo();

function trunc(str: string, len = 400): string {
  return str.length > len ? str.slice(0, len) + '…' : str;
}

export async function buildWorkforceContext(actor: AccessTokenPayload): Promise<string> {
  const today = new Date().toISOString().slice(0, 10);
  const twoWeeksAgo = new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10);
  const sections: string[] = [`Today: ${today}`];

  if (actor.role === ROLES.EMPLOYEE) {
    const emp = actor.employeeId
      ? await empRepo.findById(actor.employeeId)
      : await empRepo.findByUserId(actor.sub);

    if (emp) {
      sections.push(
        `[Your profile] ${emp.firstName} ${emp.lastName} | ${emp.jobTitle} | ${emp.departmentName ?? 'No dept'} | Hired: ${emp.hireDate?.slice(0, 10)}`,
      );
      const att = await attRepo.findRecent(emp.id, twoWeeksAgo);
      sections.push(`[Your attendance last 14d] ${att.map((a) => `${a.date}:${a.status}`).join(', ') || 'No records'}`);
      const leaves = await leaveRepo.findForEmployee(emp.id);
      sections.push(`[Your leave requests] ${leaves.map((l) => `${l.type} ${l.startDate}..${l.endDate} (${l.status})`).join('; ') || 'None'}`);
    }
  } else if (actor.role === ROLES.TEAM_LEADER) {
    const team = await empRepo.findByManagerId(actor.sub);
    sections.push(`[Your team] ${team.map((e) => `${e.firstName} ${e.lastName} (${e.jobTitle})`).join(', ')}`);

    const todayAtt = await attRepo.findToday(today);
    const teamIds = new Set(team.map((e) => e.id));
    const teamAtt = todayAtt.filter((a) => teamIds.has(a.employeeId));
    sections.push(`[Team attendance today] ${teamAtt.map((a) => `${a.employeeName}:${a.status}`).join(', ') || 'No check-ins'}`);

    const pendingLeaves = await leaveRepo.findPending();
    const teamLeaves = pendingLeaves.filter((l) => l.departmentId && team.some((e) => e.departmentId === l.departmentId));
    sections.push(`[Team pending leaves] ${teamLeaves.map((l) => `${l.employeeName}: ${l.type} ${l.startDate}..${l.endDate}`).join('; ') || 'None'}`);
  } else {
    // HR Manager / Super Admin
    const allEmps = await empRepo.findAll();
    const depts = await deptRepo.findAll();
    const countByDept = new Map<string, number>();
    for (const e of allEmps.filter((e) => e.status === 'active')) {
      const k = e.departmentName ?? 'No dept';
      countByDept.set(k, (countByDept.get(k) ?? 0) + 1);
    }
    sections.push(`[Company] Headcount: ${allEmps.filter((e) => e.status === 'active').length} active / ${allEmps.length} total`);
    sections.push(`[By dept] ${[...countByDept.entries()].map(([d, n]) => `${d}:${n}`).join(', ')}`);

    const todayAtt = await attRepo.findToday(today);
    const presentCount = todayAtt.filter((a) => a.status === 'present' || a.status === 'late').length;
    sections.push(`[Attendance today] Present/late: ${presentCount} | On leave: ${todayAtt.filter((a) => a.status === 'on_leave').length}`);

    const pendingLeaves = await leaveRepo.findPending();
    sections.push(`[Pending leaves] ${pendingLeaves.length} requests awaiting approval`);

    const expiringContracts = await contractRepo.findExpiringSoon();
    sections.push(`[Contracts expiring/expired] ${expiringContracts.map((c) => `${c.employeeName} (${c.contractNumber}) ends ${c.endDate?.slice(0, 10)}`).join('; ') || 'None'}`);

    // Recent hires this month
    const thisMonth = today.slice(0, 7);
    const recentHires = allEmps.filter((e) => e.hireDate?.slice(0, 7) === thisMonth);
    if (recentHires.length) {
      sections.push(`[New hires this month] ${recentHires.map((e) => `${e.firstName} ${e.lastName} (${e.jobTitle})`).join(', ')}`);
    }
  }

  return trunc(sections.join('\n'), 4000);
}

export async function buildReportData(
  topic: string,
  actor: AccessTokenPayload,
): Promise<string> {
  // Re-use the context builder and add topic-specific framing
  const ctx = await buildWorkforceContext(actor);
  return `Report topic: ${topic}\n\n${ctx}`;
}
