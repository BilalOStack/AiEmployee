import { Router } from 'express';
import { changeRoleSchema, PERMISSIONS } from '@worksphere/shared';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { changeRoleHandler, listUsersHandler, setStatusHandler } from './user.controller.js';

export const userRouter = Router();

userRouter.use(authenticate, authorize(PERMISSIONS.USER_MANAGE_ROLES));

userRouter.get('/', listUsersHandler);
userRouter.patch('/:id/role', validate(changeRoleSchema), changeRoleHandler);
userRouter.patch('/:id/status', setStatusHandler);
