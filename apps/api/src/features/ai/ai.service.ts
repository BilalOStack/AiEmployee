import { z } from 'zod';
import type {
  AccessTokenPayload,
  AiChatRequest,
  AiChatResponse,
  AiConversationDoc,
  AiInsightReport,
  AiMessageDoc,
  AiReportInput,
} from '@worksphere/shared';
import { ForbiddenError, NotFoundError } from '../../lib/errors.js';
import { recordAudit } from '../../services/audit.service.js';
import { conversationRepository, messageRepository } from './ai.repository.js';
import { completeJson, completeText } from './openai.client.js';
import { buildReportData, buildWorkforceContext } from './context.service.js';

const insightReportSchema = z.object({
  title: z.string(),
  summary: z.string(),
  sections: z.array(z.object({
    heading: z.string(),
    content: z.string(),
    metrics: z.array(z.object({
      label: z.string(),
      value: z.string(),
      trend: z.enum(['up', 'down', 'flat']).optional(),
    })).optional(),
  })),
});

export async function chat(
  actor: AccessTokenPayload,
  input: AiChatRequest,
): Promise<AiChatResponse> {
  let conversationId = input.conversationId;

  if (conversationId) {
    const conv = await conversationRepository.findById(conversationId);
    if (!conv) throw new NotFoundError('Conversation');
    if (conv.userId !== actor.sub) throw new ForbiddenError();
  } else {
    const title = input.message.slice(0, 60);
    const now = new Date().toISOString();
    const conv = await conversationRepository.create({
      userId: actor.sub,
      title,
      lastMessageAt: now,
      messageCount: 0,
    });
    conversationId = conv.id;
  }

  // Persist user message
  await messageRepository.add(conversationId, { role: 'user', content: input.message });

  // Build context
  const context = await buildWorkforceContext(actor);
  const systemPrompt = `You are the WorkSphere AI HR assistant. Answer using ONLY the workforce context below. Caller role: ${actor.role}. Be concise and use markdown.\n\nWorkforce context:\n${context}`;

  // Get recent history for this conversation
  const history = await messageRepository.listChronological(conversationId, 12);
  const messages = history.map((m) => ({ role: m.role, content: m.content }));

  const responseText = await completeText(systemPrompt, messages);

  const assistantMsg = await messageRepository.add(conversationId, {
    role: 'assistant',
    content: responseText,
  });

  // Update conversation metadata
  await conversationRepository.update(conversationId, {
    lastMessageAt: new Date().toISOString(),
    messageCount: history.length + 2,
  });

  await recordAudit({
    action: 'ai.chat',
    actorId: actor.sub,
    actorName: actor.email,
    actorRole: actor.role,
    description: 'AI chat message',
    metadata: { conversationId },
  });

  return { conversationId, message: assistantMsg };
}

export async function listConversations(actor: AccessTokenPayload): Promise<AiConversationDoc[]> {
  return conversationRepository.listForUser(actor.sub);
}

export async function listMessages(actor: AccessTokenPayload, conversationId: string): Promise<AiMessageDoc[]> {
  const conv = await conversationRepository.findByIdOrThrow(conversationId, 'Conversation');
  if (conv.userId !== actor.sub) throw new ForbiddenError();
  return messageRepository.listChronological(conversationId, 40);
}

export async function deleteConversation(actor: AccessTokenPayload, conversationId: string): Promise<void> {
  const conv = await conversationRepository.findByIdOrThrow(conversationId, 'Conversation');
  if (conv.userId !== actor.sub) throw new ForbiddenError();
  await messageRepository.deleteAll(conversationId);
  await conversationRepository.delete(conversationId);
}

export async function generateReport(
  actor: AccessTokenPayload,
  input: AiReportInput,
): Promise<AiInsightReport> {
  const data = await buildReportData(input.topic, actor);
  const query = input.query ? `\n\nFocus: ${input.query}` : '';

  const systemPrompt = `You are a workforce analytics expert. Generate a structured report from the data provided. Return valid JSON matching the schema: {title:string, summary:string, sections:[{heading:string, content:string, metrics?:[{label:string, value:string, trend?:'up'|'down'|'flat'}]}]}`;

  let result: z.infer<typeof insightReportSchema> | null = null;

  // Try twice on parse failure
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await completeJson<unknown>(systemPrompt, data + query);
      result = insightReportSchema.parse(raw);
      break;
    } catch {
      if (attempt === 1) {
        const { ExternalServiceError } = await import('../../lib/errors.js');
        throw new ExternalServiceError('AI', 'AI failed to generate a valid report. Please try again.');
      }
    }
  }

  await recordAudit({
    action: 'ai.report_generated',
    actorId: actor.sub,
    actorName: actor.email,
    actorRole: actor.role,
    description: `Generated ${input.topic} report`,
  });

  return {
    title: result!.title,
    generatedAt: new Date().toISOString(),
    summary: result!.summary,
    sections: result!.sections,
  };
}
