import { Router } from 'express';
import {
  createEmployeeSchema,
  employeeListQuerySchema,
  PERMISSIONS,
  updateEmployeeSchema,
  uploadDocumentSchema,
} from '@worksphere/shared';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import {
  createEmployeeHandler,
  deleteDocumentHandler,
  deleteEmployeeHandler,
  getDocumentsHandler,
  getEmployeeHandler,
  getHistoryHandler,
  listEmployeesHandler,
  updateEmployeeHandler,
  uploadDocumentHandler,
} from './employee.controller.js';
import { uploadSingleDocument } from './upload.middleware.js';

export const employeeRouter = Router();

employeeRouter.use(authenticate);

employeeRouter.get(
  '/',
  authorize(PERMISSIONS.EMPLOYEE_READ_ALL, PERMISSIONS.EMPLOYEE_READ_TEAM, PERMISSIONS.EMPLOYEE_READ_SELF),
  validate(employeeListQuerySchema, 'query'),
  listEmployeesHandler,
);

employeeRouter.post(
  '/',
  authorize(PERMISSIONS.EMPLOYEE_CREATE),
  validate(createEmployeeSchema),
  createEmployeeHandler,
);

employeeRouter.get(
  '/:id',
  authorize(PERMISSIONS.EMPLOYEE_READ_ALL, PERMISSIONS.EMPLOYEE_READ_TEAM, PERMISSIONS.EMPLOYEE_READ_SELF),
  getEmployeeHandler,
);

employeeRouter.patch(
  '/:id',
  authorize(PERMISSIONS.EMPLOYEE_UPDATE),
  validate(updateEmployeeSchema),
  updateEmployeeHandler,
);

employeeRouter.delete(
  '/:id',
  authorize(PERMISSIONS.EMPLOYEE_DELETE),
  deleteEmployeeHandler,
);

employeeRouter.get(
  '/:id/history',
  authorize(PERMISSIONS.EMPLOYEE_READ_ALL, PERMISSIONS.EMPLOYEE_READ_TEAM, PERMISSIONS.EMPLOYEE_READ_SELF),
  getHistoryHandler,
);

employeeRouter.get(
  '/:id/documents',
  authorize(PERMISSIONS.EMPLOYEE_READ_ALL, PERMISSIONS.EMPLOYEE_READ_TEAM, PERMISSIONS.EMPLOYEE_READ_SELF),
  getDocumentsHandler,
);

employeeRouter.post(
  '/:id/documents',
  authorize(PERMISSIONS.EMPLOYEE_DOCUMENT_UPLOAD),
  uploadSingleDocument,
  validate(uploadDocumentSchema),
  uploadDocumentHandler,
);

employeeRouter.delete(
  '/:id/documents/:docId',
  authorize(PERMISSIONS.EMPLOYEE_DOCUMENT_UPLOAD),
  deleteDocumentHandler,
);
