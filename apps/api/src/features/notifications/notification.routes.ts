import { Router } from 'express';
import { broadcastSchema, PERMISSIONS, registerFcmTokenSchema } from '@worksphere/shared';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import {
  broadcastHandler,
  listHandler,
  markAllReadHandler,
  markReadHandler,
  registerTokenHandler,
  unreadCountHandler,
} from './notification.controller.js';

export const notificationRouter = Router();

notificationRouter.use(authenticate);

notificationRouter.get('/unread-count', unreadCountHandler);
notificationRouter.post('/read-all', markAllReadHandler);
notificationRouter.post('/tokens', validate(registerFcmTokenSchema), registerTokenHandler);
notificationRouter.post(
  '/broadcast',
  authorize(PERMISSIONS.NOTIFICATION_BROADCAST),
  validate(broadcastSchema),
  broadcastHandler,
);

notificationRouter.get('/', listHandler);
notificationRouter.post('/:id/read', markReadHandler);
