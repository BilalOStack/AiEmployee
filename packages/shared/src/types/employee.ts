import type { BaseDocument, ISODateString } from './common.js';

export const EMPLOYMENT_TYPES = ['full_time', 'part_time', 'contract', 'intern'] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const EMPLOYEE_STATUSES = ['active', 'on_leave', 'suspended', 'terminated'] as const;
export type EmployeeStatus = (typeof EMPLOYEE_STATUSES)[number];

export interface SalaryInfo {
  amount: number;
  currency: string;
  /** Pay period the amount refers to. */
  period: 'monthly' | 'yearly' | 'hourly';
  effectiveDate: ISODateString;
}

export interface EmergencyContact {
  name: string;
  relationship: string;
  phone: string;
}

/** Firestore `employees` document — the HR profile. */
export interface EmployeeDoc extends BaseDocument {
  /** Linked users/{id}; null for profiles created before the person registers. */
  userId: string | null;
  employeeCode: string; // e.g. WS-0042, human-facing unique id
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  jobTitle: string;
  departmentId: string | null;
  /** users/{id} of this employee's team leader. */
  managerId: string | null;
  employmentType: EmploymentType;
  status: EmployeeStatus;
  hireDate: ISODateString;
  terminationDate: ISODateString | null;
  salary: SalaryInfo | null;
  address: string | null;
  dateOfBirth: ISODateString | null;
  emergencyContact: EmergencyContact | null;
  skills: string[];
  /** Denormalized for list rendering without joins. */
  departmentName: string | null;
}

/** employees/{id}/history subcollection — immutable employment events. */
export interface EmploymentHistoryEntry extends BaseDocument {
  type: 'hired' | 'promotion' | 'transfer' | 'salary_change' | 'status_change' | 'terminated';
  title: string;
  description: string;
  effectiveDate: ISODateString;
  /** users/{id} of the actor who recorded the event. */
  recordedBy: string;
  /** Structured before/after snapshot for the changed fields. */
  changes?: Record<string, { from: unknown; to: unknown }>;
}

export const DOCUMENT_CATEGORIES = ['contract', 'id', 'certificate', 'resume', 'other'] as const;
export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

/** employees/{id}/documents subcollection. */
export interface EmployeeDocument extends BaseDocument {
  name: string;
  category: DocumentCategory;
  storagePath: string;
  downloadUrl: string;
  contentType: string;
  sizeBytes: number;
  uploadedBy: string;
}

export interface DepartmentDoc extends BaseDocument {
  name: string;
  description: string | null;
  /** users/{id} of the department head. */
  headId: string | null;
  /** Denormalized count, maintained on employee writes. */
  employeeCount: number;
}
