import { Router } from 'express';
import { auditListQuerySchema, PERMISSIONS } from '@worksphere/shared';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { listAuditHandler } from './audit.controller.js';

export const auditRouter = Router();

auditRouter.get(
  '/',
  authenticate,
  authorize(PERMISSIONS.AUDIT_READ),
  validate(auditListQuerySchema, 'query'),
  listAuditHandler,
);
