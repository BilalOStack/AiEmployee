import { z } from 'zod';
import { CONTRACT_STATUSES, CONTRACT_TYPES } from '../types/contract.js';

const isoDate = z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date');

export const createContractSchema = z
  .object({
    employeeId: z.string().min(1, 'Employee is required'),
    type: z.enum(CONTRACT_TYPES),
    title: z.string().min(3, 'Contract title is required').max(150),
    startDate: isoDate,
    endDate: isoDate.nullable().optional(),
    salary: z.object({
      amount: z.number().positive(),
      currency: z.string().length(3).toUpperCase(),
      period: z.enum(['monthly', 'yearly', 'hourly']),
    }),
    reminderDays: z.number().int().min(1).max(180).default(30),
    terms: z.string().max(10000).nullable().optional(),
  })
  .refine((d) => d.type === 'permanent' || !!d.endDate, {
    message: 'End date is required for non-permanent contracts',
    path: ['endDate'],
  });
export type CreateContractInput = z.infer<typeof createContractSchema>;

export const updateContractSchema = z.object({
  title: z.string().min(3).max(150).optional(),
  endDate: isoDate.nullable().optional(),
  salary: z
    .object({
      amount: z.number().positive(),
      currency: z.string().length(3).toUpperCase(),
      period: z.enum(['monthly', 'yearly', 'hourly']),
    })
    .optional(),
  reminderDays: z.number().int().min(1).max(180).optional(),
  terms: z.string().max(10000).nullable().optional(),
  status: z.enum(CONTRACT_STATUSES).optional(),
});
export type UpdateContractInput = z.infer<typeof updateContractSchema>;

export const renewContractSchema = z.object({
  startDate: isoDate,
  endDate: isoDate.nullable(),
  salary: z
    .object({
      amount: z.number().positive(),
      currency: z.string().length(3).toUpperCase(),
      period: z.enum(['monthly', 'yearly', 'hourly']),
    })
    .optional(),
  reminderDays: z.number().int().min(1).max(180).optional(),
  terms: z.string().max(10000).nullable().optional(),
});
export type RenewContractInput = z.infer<typeof renewContractSchema>;

export const contractListQuerySchema = z.object({
  employeeId: z.string().optional(),
  status: z.enum(CONTRACT_STATUSES).optional(),
  type: z.enum(CONTRACT_TYPES).optional(),
  expiringWithinDays: z.coerce.number().int().min(1).max(365).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type ContractListQuery = z.infer<typeof contractListQuerySchema>;
