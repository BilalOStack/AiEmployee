import { Router } from 'express';
import { PERMISSIONS } from '@worksphere/shared';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { overviewHandler } from './analytics.controller.js';

export const analyticsRouter = Router();

analyticsRouter.get(
  '/overview',
  authenticate,
  authorize(PERMISSIONS.ANALYTICS_VIEW_TEAM, PERMISSIONS.ANALYTICS_VIEW_ALL),
  overviewHandler,
);
