import type { Request, Response } from 'express';
import { asyncHandler, created, ok } from '../../lib/http.js';
import * as aiService from './ai.service.js';

export const chatHandler = asyncHandler(async (req: Request, res: Response) => {
  const result = await aiService.chat(req.user!, req.body);
  ok(res, result);
});

export const listConversationsHandler = asyncHandler(async (req: Request, res: Response) => {
  const convs = await aiService.listConversations(req.user!);
  ok(res, convs);
});

export const listMessagesHandler = asyncHandler(async (req: Request, res: Response) => {
  const messages = await aiService.listMessages(req.user!, req.params['id']!);
  ok(res, messages);
});

export const deleteConversationHandler = asyncHandler(async (req: Request, res: Response) => {
  await aiService.deleteConversation(req.user!, req.params['id']!);
  ok(res, { ok: true });
});

export const generateReportHandler = asyncHandler(async (req: Request, res: Response) => {
  const report = await aiService.generateReport(req.user!, req.body);
  ok(res, report);
});
