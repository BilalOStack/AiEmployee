import type { BaseDocument, ISODateString } from './common.js';

/** Firestore `aiConversations` document. */
export interface AiConversationDoc extends BaseDocument {
  userId: string;
  title: string;
  /** Denormalized preview of the latest exchange. */
  lastMessageAt: ISODateString;
  messageCount: number;
}

/** aiConversations/{id}/messages subcollection. */
export interface AiMessageDoc extends BaseDocument {
  role: 'user' | 'assistant';
  content: string;
  /** Tool/insight the assistant used to ground its answer, if any. */
  sources?: AiInsightSource[];
}

export interface AiInsightSource {
  kind: 'attendance' | 'leave' | 'contracts' | 'employees' | 'analytics';
  description: string;
}

export interface AiChatRequest {
  conversationId?: string;
  message: string;
}

export interface AiChatResponse {
  conversationId: string;
  message: AiMessageDoc;
}

export interface AiInsightReport {
  title: string;
  generatedAt: ISODateString;
  summary: string;
  sections: Array<{
    heading: string;
    content: string;
    metrics?: Array<{ label: string; value: string; trend?: 'up' | 'down' | 'flat' }>;
  }>;
}
