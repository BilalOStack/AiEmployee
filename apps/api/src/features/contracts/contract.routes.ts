import { Router } from 'express';
import {
  contractListQuerySchema,
  createContractSchema,
  PERMISSIONS,
  renewContractSchema,
  updateContractSchema,
} from '@worksphere/shared';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import {
  createContractHandler,
  deleteContractHandler,
  getContractHandler,
  getRiskHandler,
  listContractsHandler,
  renewContractHandler,
  updateContractHandler,
} from './contract.controller.js';

export const contractRouter = Router();

contractRouter.use(authenticate);

contractRouter.get(
  '/insights/risk',
  authorize(PERMISSIONS.AI_INSIGHTS_ALL),
  getRiskHandler,
);

contractRouter.get(
  '/',
  authorize(PERMISSIONS.CONTRACT_READ_ALL, PERMISSIONS.CONTRACT_READ_SELF),
  validate(contractListQuerySchema, 'query'),
  listContractsHandler,
);

contractRouter.post(
  '/',
  authorize(PERMISSIONS.CONTRACT_CREATE),
  validate(createContractSchema),
  createContractHandler,
);

contractRouter.get(
  '/:id',
  authorize(PERMISSIONS.CONTRACT_READ_ALL, PERMISSIONS.CONTRACT_READ_SELF),
  getContractHandler,
);

contractRouter.patch(
  '/:id',
  authorize(PERMISSIONS.CONTRACT_UPDATE),
  validate(updateContractSchema),
  updateContractHandler,
);

contractRouter.post(
  '/:id/renew',
  authorize(PERMISSIONS.CONTRACT_UPDATE),
  validate(renewContractSchema),
  renewContractHandler,
);

contractRouter.delete(
  '/:id',
  authorize(PERMISSIONS.CONTRACT_DELETE),
  deleteContractHandler,
);
