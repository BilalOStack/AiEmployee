import { QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ApiClientError } from './api-client';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (failureCount, error) => {
        // Never retry auth/permission failures; retry transient errors twice.
        if (error instanceof ApiClientError && error.status > 0 && error.status < 500) {
          return false;
        }
        return failureCount < 2;
      },
      refetchOnWindowFocus: false,
    },
    mutations: {
      onError: (error) => {
        const message =
          error instanceof ApiClientError ? error.message : 'Something went wrong. Please try again.';
        toast.error(message);
      },
    },
  },
});

/** Centralized query-key factory: avoids key drift across features. */
export const queryKeys = {
  me: ['me'] as const,
  employees: {
    all: ['employees'] as const,
    list: (params: Record<string, unknown>) => ['employees', 'list', params] as const,
    detail: (id: string) => ['employees', 'detail', id] as const,
    history: (id: string) => ['employees', 'history', id] as const,
    documents: (id: string) => ['employees', 'documents', id] as const,
  },
  departments: {
    all: ['departments'] as const,
  },
  attendance: {
    all: ['attendance'] as const,
    today: ['attendance', 'today'] as const,
    list: (params: Record<string, unknown>) => ['attendance', 'list', params] as const,
    report: (params: Record<string, unknown>) => ['attendance', 'report', params] as const,
  },
  leave: {
    all: ['leave'] as const,
    list: (params: Record<string, unknown>) => ['leave', 'list', params] as const,
    balance: (employeeId: string, year: number) => ['leave', 'balance', employeeId, year] as const,
    calendar: (params: Record<string, unknown>) => ['leave', 'calendar', params] as const,
  },
  contracts: {
    all: ['contracts'] as const,
    list: (params: Record<string, unknown>) => ['contracts', 'list', params] as const,
    detail: (id: string) => ['contracts', 'detail', id] as const,
    risk: ['contracts', 'risk'] as const,
  },
  notifications: {
    all: ['notifications'] as const,
    list: ['notifications', 'list'] as const,
    unreadCount: ['notifications', 'unread-count'] as const,
  },
  ai: {
    conversations: ['ai', 'conversations'] as const,
    messages: (conversationId: string) => ['ai', 'messages', conversationId] as const,
  },
  analytics: {
    overview: (params?: Record<string, unknown>) => ['analytics', 'overview', params ?? {}] as const,
  },
  audit: {
    list: (params: Record<string, unknown>) => ['audit', 'list', params] as const,
  },
  users: {
    list: (params: Record<string, unknown>) => ['users', 'list', params] as const,
  },
} as const;
