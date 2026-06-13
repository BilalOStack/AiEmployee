/**
 * Firestore collection names. Single source of truth — backend repositories
 * and security rules must reference these names.
 */
export const COLLECTIONS = {
  USERS: 'users',
  EMPLOYEES: 'employees',
  DEPARTMENTS: 'departments',
  ATTENDANCE: 'attendance',
  LEAVE_REQUESTS: 'leaveRequests',
  LEAVE_BALANCES: 'leaveBalances',
  CONTRACTS: 'contracts',
  NOTIFICATIONS: 'notifications',
  AUDIT_LOGS: 'auditLogs',
  AI_CONVERSATIONS: 'aiConversations',
  REFRESH_TOKENS: 'refreshTokens',
  FCM_TOKENS: 'fcmTokens',
  COMPANY_SETTINGS: 'companySettings',
} as const;

export type CollectionName = (typeof COLLECTIONS)[keyof typeof COLLECTIONS];

/** Subcollections nested under a parent document. */
export const SUBCOLLECTIONS = {
  /** employees/{id}/history */
  EMPLOYMENT_HISTORY: 'history',
  /** employees/{id}/documents */
  EMPLOYEE_DOCUMENTS: 'documents',
  /** aiConversations/{id}/messages */
  AI_MESSAGES: 'messages',
} as const;
