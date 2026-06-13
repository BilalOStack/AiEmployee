import { ROLES, type Role } from './roles.js';

/**
 * Fine-grained permission keys. RBAC checks happen against these,
 * never against raw roles, so policy changes stay in this one file.
 */
export const PERMISSIONS = {
  // Employees
  EMPLOYEE_CREATE: 'employee:create',
  EMPLOYEE_READ_ALL: 'employee:read:all',
  EMPLOYEE_READ_TEAM: 'employee:read:team',
  EMPLOYEE_READ_SELF: 'employee:read:self',
  EMPLOYEE_UPDATE: 'employee:update',
  EMPLOYEE_UPDATE_SALARY: 'employee:update:salary',
  EMPLOYEE_DELETE: 'employee:delete',
  EMPLOYEE_DOCUMENT_UPLOAD: 'employee:document:upload',

  // Departments
  DEPARTMENT_MANAGE: 'department:manage',
  DEPARTMENT_READ: 'department:read',

  // Attendance
  ATTENDANCE_CHECK_SELF: 'attendance:check:self',
  ATTENDANCE_READ_SELF: 'attendance:read:self',
  ATTENDANCE_READ_TEAM: 'attendance:read:team',
  ATTENDANCE_READ_ALL: 'attendance:read:all',
  ATTENDANCE_ADJUST: 'attendance:adjust',
  ATTENDANCE_REPORT: 'attendance:report',

  // Leave
  LEAVE_REQUEST_SELF: 'leave:request:self',
  LEAVE_READ_SELF: 'leave:read:self',
  LEAVE_READ_TEAM: 'leave:read:team',
  LEAVE_READ_ALL: 'leave:read:all',
  LEAVE_APPROVE_TEAM: 'leave:approve:team',
  LEAVE_APPROVE_ALL: 'leave:approve:all',
  LEAVE_BALANCE_MANAGE: 'leave:balance:manage',

  // Contracts
  CONTRACT_CREATE: 'contract:create',
  CONTRACT_READ_SELF: 'contract:read:self',
  CONTRACT_READ_ALL: 'contract:read:all',
  CONTRACT_UPDATE: 'contract:update',
  CONTRACT_DELETE: 'contract:delete',

  // AI assistant
  AI_CHAT: 'ai:chat',
  AI_INSIGHTS_TEAM: 'ai:insights:team',
  AI_INSIGHTS_ALL: 'ai:insights:all',

  // Analytics
  ANALYTICS_VIEW_TEAM: 'analytics:view:team',
  ANALYTICS_VIEW_ALL: 'analytics:view:all',

  // Audit
  AUDIT_READ: 'audit:read',

  // Notifications
  NOTIFICATION_BROADCAST: 'notification:broadcast',

  // System administration
  USER_MANAGE_ROLES: 'user:manage:roles',
  SETTINGS_MANAGE: 'settings:manage',
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

const P = PERMISSIONS;

const EMPLOYEE_PERMISSIONS: Permission[] = [
  P.EMPLOYEE_READ_SELF,
  P.DEPARTMENT_READ,
  P.ATTENDANCE_CHECK_SELF,
  P.ATTENDANCE_READ_SELF,
  P.LEAVE_REQUEST_SELF,
  P.LEAVE_READ_SELF,
  P.CONTRACT_READ_SELF,
  P.AI_CHAT,
];

const TEAM_LEADER_PERMISSIONS: Permission[] = [
  ...EMPLOYEE_PERMISSIONS,
  P.EMPLOYEE_READ_TEAM,
  P.ATTENDANCE_READ_TEAM,
  P.LEAVE_READ_TEAM,
  P.LEAVE_APPROVE_TEAM,
  P.AI_INSIGHTS_TEAM,
  P.ANALYTICS_VIEW_TEAM,
];

const HR_MANAGER_PERMISSIONS: Permission[] = [
  ...TEAM_LEADER_PERMISSIONS,
  P.EMPLOYEE_CREATE,
  P.EMPLOYEE_READ_ALL,
  P.EMPLOYEE_UPDATE,
  P.EMPLOYEE_UPDATE_SALARY,
  P.EMPLOYEE_DOCUMENT_UPLOAD,
  P.DEPARTMENT_MANAGE,
  P.ATTENDANCE_READ_ALL,
  P.ATTENDANCE_ADJUST,
  P.ATTENDANCE_REPORT,
  P.LEAVE_READ_ALL,
  P.LEAVE_APPROVE_ALL,
  P.LEAVE_BALANCE_MANAGE,
  P.CONTRACT_CREATE,
  P.CONTRACT_READ_ALL,
  P.CONTRACT_UPDATE,
  P.AI_INSIGHTS_ALL,
  P.ANALYTICS_VIEW_ALL,
  P.NOTIFICATION_BROADCAST,
];

const SUPER_ADMIN_PERMISSIONS: Permission[] = [
  ...HR_MANAGER_PERMISSIONS,
  P.EMPLOYEE_DELETE,
  P.CONTRACT_DELETE,
  P.AUDIT_READ,
  P.USER_MANAGE_ROLES,
  P.SETTINGS_MANAGE,
];

export const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  [ROLES.EMPLOYEE]: new Set(EMPLOYEE_PERMISSIONS),
  [ROLES.TEAM_LEADER]: new Set(TEAM_LEADER_PERMISSIONS),
  [ROLES.HR_MANAGER]: new Set(HR_MANAGER_PERMISSIONS),
  [ROLES.SUPER_ADMIN]: new Set(SUPER_ADMIN_PERMISSIONS),
};

export function roleHasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}
