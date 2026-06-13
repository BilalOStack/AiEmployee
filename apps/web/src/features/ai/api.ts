import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AiChatRequest,
  AiChatResponse,
  AiConversationDoc,
  AiInsightReport,
  AiMessageDoc,
  AiReportInput,
} from '@worksphere/shared';
import { api } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-client';

export function useConversations() {
  return useQuery({
    queryKey: queryKeys.ai.conversations,
    queryFn: () => api.get<AiConversationDoc[]>('/ai/conversations'),
  });
}

export function useMessages(conversationId: string | null) {
  return useQuery({
    queryKey: queryKeys.ai.messages(conversationId ?? ''),
    queryFn: () => api.get<AiMessageDoc[]>(`/ai/conversations/${conversationId}/messages`),
    enabled: !!conversationId,
  });
}

export function useChat() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: AiChatRequest) => api.post<AiChatResponse>('/ai/chat', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.ai.conversations });
    },
  });
}

export function useDeleteConversation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/ai/conversations/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.ai.conversations }),
  });
}

export function useGenerateReport() {
  return useMutation({
    mutationFn: (data: AiReportInput) =>
      api.post<AiInsightReport>('/ai/reports', data),
  });
}
