import { z } from 'zod';
import { DOCUMENT_CATEGORIES, EMPLOYEE_STATUSES, EMPLOYMENT_TYPES } from '../types/employee.js';

const isoDate = z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date');

export const salarySchema = z.object({
  amount: z.number().positive('Salary must be positive'),
  currency: z.string().length(3, 'Use a 3-letter currency code (e.g. USD)').toUpperCase(),
  period: z.enum(['monthly', 'yearly', 'hourly']),
  effectiveDate: isoDate,
});

export const emergencyContactSchema = z.object({
  name: z.string().min(2).max(100),
  relationship: z.string().min(2).max(50),
  phone: z.string().min(5).max(30),
});

export const createEmployeeSchema = z.object({
  firstName: z.string().min(1, 'First name is required').max(60),
  lastName: z.string().min(1, 'Last name is required').max(60),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().min(5).max(30).nullable().optional(),
  jobTitle: z.string().min(2, 'Job title is required').max(100),
  departmentId: z.string().nullable().optional(),
  managerId: z.string().nullable().optional(),
  employmentType: z.enum(EMPLOYMENT_TYPES),
  hireDate: isoDate,
  salary: salarySchema.nullable().optional(),
  address: z.string().max(300).nullable().optional(),
  dateOfBirth: isoDate.nullable().optional(),
  emergencyContact: emergencyContactSchema.nullable().optional(),
  skills: z.array(z.string().min(1).max(50)).max(50).default([]),
});
export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;

export const updateEmployeeSchema = createEmployeeSchema.partial().extend({
  status: z.enum(EMPLOYEE_STATUSES).optional(),
  terminationDate: isoDate.nullable().optional(),
});
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;

export const employeeListQuerySchema = z.object({
  search: z.string().max(100).optional(),
  departmentId: z.string().optional(),
  status: z.enum(EMPLOYEE_STATUSES).optional(),
  employmentType: z.enum(EMPLOYMENT_TYPES).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.enum(['firstName', 'hireDate', 'jobTitle', 'createdAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});
export type EmployeeListQuery = z.infer<typeof employeeListQuerySchema>;

export const uploadDocumentSchema = z.object({
  name: z.string().min(1).max(150),
  category: z.enum(DOCUMENT_CATEGORIES),
});
export type UploadDocumentInput = z.infer<typeof uploadDocumentSchema>;

export const departmentSchema = z.object({
  name: z.string().min(2, 'Department name is required').max(80),
  description: z.string().max(500).nullable().optional(),
  headId: z.string().nullable().optional(),
});
export type DepartmentInput = z.infer<typeof departmentSchema>;
