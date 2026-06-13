import type { Request, Response } from 'express';
import { asyncHandler, created, ok } from '../../lib/http.js';
import * as deptService from './department.service.js';

export const listDepartmentsHandler = asyncHandler(async (_req: Request, res: Response) => {
  const depts = await deptService.listDepartments();
  ok(res, depts);
});

export const createDepartmentHandler = asyncHandler(async (req: Request, res: Response) => {
  const dept = await deptService.createDepartment(req.body, req.user!);
  created(res, dept);
});

export const updateDepartmentHandler = asyncHandler(async (req: Request, res: Response) => {
  const dept = await deptService.updateDepartment(req.params['id']!, req.body, req.user!);
  ok(res, dept);
});

export const deleteDepartmentHandler = asyncHandler(async (req: Request, res: Response) => {
  await deptService.deleteDepartment(req.params['id']!, req.user!);
  ok(res, { ok: true });
});
