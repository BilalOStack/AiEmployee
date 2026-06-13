import type { Request, Response } from 'express';
import { asyncHandler, created, noContent, ok } from '../../lib/http.js';
import * as employeeService from './employee.service.js';
import { historyRepository } from './history.repository.js';
import { documentRepository } from './document.repository.js';
import type { MulterFile } from './employee.service.js';
import type { EmployeeListQuery, PaginationMeta } from '@worksphere/shared';

export const listEmployeesHandler = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as EmployeeListQuery;
  const result = await employeeService.listEmployees(query, req.user!);
  const meta: PaginationMeta = {
    total: result.total,
    page: query.page ?? 1,
    pageSize: query.pageSize ?? 20,
    totalPages: Math.ceil(result.total / (query.pageSize ?? 20)),
  };
  ok(res, result.items, meta);
});

export const getEmployeeHandler = asyncHandler(async (req: Request, res: Response) => {
  const emp = await employeeService.getEmployee(req.params['id']!, req.user!);
  ok(res, emp);
});

export const createEmployeeHandler = asyncHandler(async (req: Request, res: Response) => {
  const emp = await employeeService.createEmployee(req.body, req.user!);
  created(res, emp);
});

export const updateEmployeeHandler = asyncHandler(async (req: Request, res: Response) => {
  const emp = await employeeService.updateEmployee(req.params['id']!, req.body, req.user!);
  ok(res, emp);
});

export const deleteEmployeeHandler = asyncHandler(async (req: Request, res: Response) => {
  await employeeService.deleteEmployee(req.params['id']!, req.user!);
  ok(res, { ok: true });
});

export const getHistoryHandler = asyncHandler(async (req: Request, res: Response) => {
  const history = await historyRepository.listForEmployee(req.params['id']!);
  ok(res, history);
});

export const getDocumentsHandler = asyncHandler(async (req: Request, res: Response) => {
  const docs = await documentRepository.listForEmployee(req.params['id']!);
  ok(res, docs);
});

export const uploadDocumentHandler = asyncHandler(async (req: Request, res: Response) => {
  const doc = await employeeService.uploadDocument(
    req.params['id']!,
    req.file as MulterFile,
    req.body,
    req.user!,
  );
  created(res, doc);
});

export const deleteDocumentHandler = asyncHandler(async (req: Request, res: Response) => {
  await employeeService.deleteDocument(req.params['id']!, req.params['docId']!, req.user!);
  ok(res, { ok: true });
});
