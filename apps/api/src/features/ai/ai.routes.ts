import { Router } from 'express';
import { aiChatSchema, aiReportSchema, PERMISSIONS } from '@worksphere/shared';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import {
  chatHandler,
  deleteConversationHandler,
  generateReportHandler,
  listConversationsHandler,
  listMessagesHandler,
} from './ai.controller.js';

export const aiRouter = Router();

aiRouter.use(authenticate);

aiRouter.post('/chat', authorize(PERMISSIONS.AI_CHAT), validate(aiChatSchema), chatHandler);
aiRouter.get('/conversations', listConversationsHandler);
aiRouter.get('/conversations/:id/messages', listMessagesHandler);
aiRouter.delete('/conversations/:id', deleteConversationHandler);
aiRouter.post(
  '/reports',
  authorize(PERMISSIONS.AI_INSIGHTS_TEAM, PERMISSIONS.AI_INSIGHTS_ALL),
  validate(aiReportSchema),
  generateReportHandler,
);
