import { Router } from 'express';
import { departmentSchema, PERMISSIONS } from '@worksphere/shared';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import {
  createDepartmentHandler,
  deleteDepartmentHandler,
  listDepartmentsHandler,
  updateDepartmentHandler,
} from './department.controller.js';

export const departmentRouter = Router();

departmentRouter.use(authenticate);

departmentRouter.get('/', listDepartmentsHandler);
departmentRouter.post('/', authorize(PERMISSIONS.DEPARTMENT_MANAGE), validate(departmentSchema), createDepartmentHandler);
departmentRouter.patch('/:id', authorize(PERMISSIONS.DEPARTMENT_MANAGE), validate(departmentSchema), updateDepartmentHandler);
departmentRouter.delete('/:id', authorize(PERMISSIONS.DEPARTMENT_MANAGE), deleteDepartmentHandler);
