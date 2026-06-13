import type { BaseDocument, ISODateString } from './common.js';

export const CONTRACT_TYPES = ['permanent', 'fixed_term', 'probation', 'freelance'] as const;
export type ContractType = (typeof CONTRACT_TYPES)[number];

export const CONTRACT_STATUSES = [
  'draft',
  'active',
  'expiring_soon',
  'expired',
  'terminated',
  'renewed',
] as const;
export type ContractStatus = (typeof CONTRACT_STATUSES)[number];

/** Firestore `contracts` document. */
export interface ContractDoc extends BaseDocument {
  employeeId: string;
  employeeName: string;
  contractNumber: string; // e.g. CT-2026-0001
  type: ContractType;
  /**
   * Status is recomputed by the contract scheduler:
   * active -> expiring_soon (<= reminderDays before endDate) -> expired.
   */
  status: ContractStatus;
  title: string;
  startDate: ISODateString;
  /** Null for permanent contracts. */
  endDate: ISODateString | null;
  salary: {
    amount: number;
    currency: string;
    period: 'monthly' | 'yearly' | 'hourly';
  };
  /** Days before endDate at which expiration alerts fire. */
  reminderDays: number;
  /** Set once an expiration reminder has been sent, to avoid re-sending. */
  reminderSentAt: ISODateString | null;
  /** contracts/{id} this one renewed. */
  renewedFromId: string | null;
  /** contracts/{id} that superseded this one. */
  renewedToId: string | null;
  documentStoragePath: string | null;
  documentUrl: string | null;
  terms: string | null;
  createdBy: string;
}

export interface ContractRiskAssessment {
  contractId: string;
  employeeName: string;
  /** 0..100 — likelihood the contract lapses without action. */
  riskScore: number;
  riskLevel: 'low' | 'medium' | 'high' | 'critical';
  factors: string[];
  recommendation: string;
}
