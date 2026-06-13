import { describe, expect, it } from 'vitest';
import { PERMISSIONS, ROLE_PERMISSIONS, roleHasPermission } from '../constants/permissions.js';
import { ROLES } from '../constants/roles.js';

describe('roleHasPermission', () => {
  it('super_admin has every permission', () => {
    const allPermissions = Object.values(PERMISSIONS);
    for (const perm of allPermissions) {
      expect(roleHasPermission(ROLES.SUPER_ADMIN, perm)).toBe(true);
    }
  });

  it('employee has read-self and check-self permissions', () => {
    expect(roleHasPermission(ROLES.EMPLOYEE, PERMISSIONS.EMPLOYEE_READ_SELF)).toBe(true);
    expect(roleHasPermission(ROLES.EMPLOYEE, PERMISSIONS.ATTENDANCE_CHECK_SELF)).toBe(true);
    expect(roleHasPermission(ROLES.EMPLOYEE, PERMISSIONS.LEAVE_REQUEST_SELF)).toBe(true);
    expect(roleHasPermission(ROLES.EMPLOYEE, PERMISSIONS.CONTRACT_READ_SELF)).toBe(true);
    expect(roleHasPermission(ROLES.EMPLOYEE, PERMISSIONS.AI_CHAT)).toBe(true);
  });

  it('employee cannot read all employees or create employees', () => {
    expect(roleHasPermission(ROLES.EMPLOYEE, PERMISSIONS.EMPLOYEE_READ_ALL)).toBe(false);
    expect(roleHasPermission(ROLES.EMPLOYEE, PERMISSIONS.EMPLOYEE_CREATE)).toBe(false);
    expect(roleHasPermission(ROLES.EMPLOYEE, PERMISSIONS.EMPLOYEE_DELETE)).toBe(false);
  });

  it('employee cannot access audit log or manage roles', () => {
    expect(roleHasPermission(ROLES.EMPLOYEE, PERMISSIONS.AUDIT_READ)).toBe(false);
    expect(roleHasPermission(ROLES.EMPLOYEE, PERMISSIONS.USER_MANAGE_ROLES)).toBe(false);
  });

  it('team_leader can read their team and approve leave', () => {
    expect(roleHasPermission(ROLES.TEAM_LEADER, PERMISSIONS.EMPLOYEE_READ_TEAM)).toBe(true);
    expect(roleHasPermission(ROLES.TEAM_LEADER, PERMISSIONS.ATTENDANCE_READ_TEAM)).toBe(true);
    expect(roleHasPermission(ROLES.TEAM_LEADER, PERMISSIONS.LEAVE_APPROVE_TEAM)).toBe(true);
    expect(roleHasPermission(ROLES.TEAM_LEADER, PERMISSIONS.ANALYTICS_VIEW_TEAM)).toBe(true);
  });

  it('team_leader cannot create employees or read all leave', () => {
    expect(roleHasPermission(ROLES.TEAM_LEADER, PERMISSIONS.EMPLOYEE_CREATE)).toBe(false);
    expect(roleHasPermission(ROLES.TEAM_LEADER, PERMISSIONS.LEAVE_READ_ALL)).toBe(false);
    expect(roleHasPermission(ROLES.TEAM_LEADER, PERMISSIONS.LEAVE_APPROVE_ALL)).toBe(false);
  });

  it('hr_manager can manage employees, contracts, and attendance', () => {
    expect(roleHasPermission(ROLES.HR_MANAGER, PERMISSIONS.EMPLOYEE_CREATE)).toBe(true);
    expect(roleHasPermission(ROLES.HR_MANAGER, PERMISSIONS.EMPLOYEE_UPDATE)).toBe(true);
    expect(roleHasPermission(ROLES.HR_MANAGER, PERMISSIONS.EMPLOYEE_UPDATE_SALARY)).toBe(true);
    expect(roleHasPermission(ROLES.HR_MANAGER, PERMISSIONS.CONTRACT_CREATE)).toBe(true);
    expect(roleHasPermission(ROLES.HR_MANAGER, PERMISSIONS.ATTENDANCE_ADJUST)).toBe(true);
    expect(roleHasPermission(ROLES.HR_MANAGER, PERMISSIONS.ANALYTICS_VIEW_ALL)).toBe(true);
  });

  it('hr_manager cannot delete employees or contracts', () => {
    expect(roleHasPermission(ROLES.HR_MANAGER, PERMISSIONS.EMPLOYEE_DELETE)).toBe(false);
    expect(roleHasPermission(ROLES.HR_MANAGER, PERMISSIONS.CONTRACT_DELETE)).toBe(false);
  });

  it('hr_manager cannot manage user roles', () => {
    expect(roleHasPermission(ROLES.HR_MANAGER, PERMISSIONS.USER_MANAGE_ROLES)).toBe(false);
    expect(roleHasPermission(ROLES.HR_MANAGER, PERMISSIONS.AUDIT_READ)).toBe(false);
  });

  it('super_admin can delete and manage roles', () => {
    expect(roleHasPermission(ROLES.SUPER_ADMIN, PERMISSIONS.EMPLOYEE_DELETE)).toBe(true);
    expect(roleHasPermission(ROLES.SUPER_ADMIN, PERMISSIONS.CONTRACT_DELETE)).toBe(true);
    expect(roleHasPermission(ROLES.SUPER_ADMIN, PERMISSIONS.AUDIT_READ)).toBe(true);
    expect(roleHasPermission(ROLES.SUPER_ADMIN, PERMISSIONS.USER_MANAGE_ROLES)).toBe(true);
    expect(roleHasPermission(ROLES.SUPER_ADMIN, PERMISSIONS.SETTINGS_MANAGE)).toBe(true);
  });

  it('permissions are strictly additive — lower role is a subset of higher', () => {
    const employeePerms = ROLE_PERMISSIONS[ROLES.EMPLOYEE];
    const tlPerms = ROLE_PERMISSIONS[ROLES.TEAM_LEADER];
    const hrPerms = ROLE_PERMISSIONS[ROLES.HR_MANAGER];
    const saPerms = ROLE_PERMISSIONS[ROLES.SUPER_ADMIN];

    for (const p of employeePerms) {
      expect(tlPerms.has(p)).toBe(true);
      expect(hrPerms.has(p)).toBe(true);
      expect(saPerms.has(p)).toBe(true);
    }
    for (const p of tlPerms) {
      expect(hrPerms.has(p)).toBe(true);
      expect(saPerms.has(p)).toBe(true);
    }
    for (const p of hrPerms) {
      expect(saPerms.has(p)).toBe(true);
    }
  });
});
