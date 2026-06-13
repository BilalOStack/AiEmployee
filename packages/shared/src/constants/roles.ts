/**
 * Role hierarchy for WorkSphere AI.
 * Higher number = more privilege. Used for "at least role X" checks.
 */
export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  HR_MANAGER: 'hr_manager',
  TEAM_LEADER: 'team_leader',
  EMPLOYEE: 'employee',
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const ROLE_HIERARCHY: Record<Role, number> = {
  [ROLES.SUPER_ADMIN]: 100,
  [ROLES.HR_MANAGER]: 75,
  [ROLES.TEAM_LEADER]: 50,
  [ROLES.EMPLOYEE]: 25,
};

export const ROLE_LABELS: Record<Role, string> = {
  [ROLES.SUPER_ADMIN]: 'Super Admin',
  [ROLES.HR_MANAGER]: 'HR Manager',
  [ROLES.TEAM_LEADER]: 'Team Leader',
  [ROLES.EMPLOYEE]: 'Employee',
};

export const ALL_ROLES: Role[] = Object.values(ROLES);

/** True when `actor` sits at or above `required` in the hierarchy. */
export function hasRoleAtLeast(actor: Role, required: Role): boolean {
  return ROLE_HIERARCHY[actor] >= ROLE_HIERARCHY[required];
}
