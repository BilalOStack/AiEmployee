import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  MessageSquarePlus,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { queryKeys } from '@/lib/query-client';
import type { AiMessageDoc } from '@worksphere/shared';
import {
  useChat,
  useConversations,
  useDeleteConversation,
  useMessages,
} from '../api';

function ChatMessage({ message }: { message: AiMessageDoc }) {
  const isUser = message.role === 'user';
  return (
    <div className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 mt-0.5">
          <Bot className="h-4 w-4 text-primary" />
        </div>
      )}
      <div
        className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
          isUser
            ? 'bg-primary text-primary-foreground rounded-br-sm'
            : 'bg-muted text-foreground rounded-bl-sm'
        }`}
      >
        <p className="whitespace-pre-wrap">{message.content}</p>
        {message.sources && message.sources.length > 0 && (
          <div className="mt-2 border-t border-foreground/10 pt-2 flex flex-wrap gap-1">
            {message.sources.map((s, i) => (
              <span key={i} className="inline-flex items-center rounded-md bg-foreground/10 px-1.5 py-0.5 text-xs capitalize">
                {s.kind}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const STARTER_PROMPTS = [
  'How many employees are on leave this week?',
  'Show me attendance trends for last month',
  'Which contracts are expiring soon?',
  'Give me a summary of pending leave requests',
];

export default function AiAssistantPage() {
  const qc = useQueryClient();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [localMessages, setLocalMessages] = useState<AiMessageDoc[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data: conversations, isLoading: loadingConvs } = useConversations();
  const { data: serverMessages, isLoading: loadingMsgs } = useMessages(conversationId);
  const chatMutation = useChat();
  const deleteMutation = useDeleteConversation();

  // Sync server messages into local state when conversation changes
  useEffect(() => {
    if (serverMessages) {
      setLocalMessages(serverMessages);
    }
  }, [serverMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [localMessages]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || chatMutation.isPending) return;

    const userMsg: AiMessageDoc = {
      id: `local-${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setLocalMessages((prev) => [...prev, userMsg]);
    setInput('');

    const result = await chatMutation.mutateAsync({
      conversationId: conversationId ?? undefined,
      message: trimmed,
    });

    if (!conversationId) {
      setConversationId(result.conversationId);
    }
    setLocalMessages((prev) => [...prev.filter((m) => m.id !== userMsg.id), userMsg, result.message]);

    // Refresh messages from server to get proper IDs
    qc.invalidateQueries({ queryKey: queryKeys.ai.messages(result.conversationId) });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const startNewChat = () => {
    setConversationId(null);
    setLocalMessages([]);
    setInput('');
  };

  const handleDeleteConversation = async () => {
    if (!deleteTarget) return;
    await deleteMutation.mutateAsync(deleteTarget);
    if (conversationId === deleteTarget) startNewChat();
    setDeleteTarget(null);
  };

  const isEmpty = localMessages.length === 0 && !loadingMsgs;

  return (
    <div className="flex h-[calc(100vh-8rem)] gap-4">
      {/* Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col gap-2 md:flex">
        <Button variant="outline" className="justify-start gap-2" onClick={startNewChat}>
          <MessageSquarePlus className="h-4 w-4" />
          New conversation
        </Button>
        <div className="flex-1 overflow-y-auto space-y-1">
          {loadingConvs
            ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-9 w-full rounded-md" />)
            : conversations?.map((conv) => (
                <div
                  key={conv.id}
                  className={`group flex items-center justify-between rounded-md px-3 py-2 text-sm cursor-pointer hover:bg-muted/60 ${
                    conversationId === conv.id ? 'bg-muted' : ''
                  }`}
                  onClick={() => {
                    setConversationId(conv.id);
                    setLocalMessages([]);
                  }}
                >
                  <span className="truncate flex-1">{conv.title}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 shrink-0 opacity-0 group-hover:opacity-100"
                    onClick={(e) => { e.stopPropagation(); setDeleteTarget(conv.id); }}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                  </Button>
                </div>
              ))}
        </div>
      </aside>

      {/* Chat area */}
      <div className="flex flex-1 flex-col rounded-lg border bg-card overflow-hidden">
        {/* Messages */}
        <ScrollArea className="flex-1 p-4">
          {isEmpty ? (
            <div className="flex flex-col items-center justify-center h-full gap-6 py-12">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
                <Sparkles className="h-8 w-8 text-primary" />
              </div>
              <div className="text-center">
                <h2 className="text-lg font-semibold">WorkSphere AI Assistant</h2>
                <p className="mt-1 text-sm text-muted-foreground max-w-sm">
                  Ask me anything about your workforce — attendance, leave, contracts, or HR insights.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-lg w-full">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    className="rounded-lg border bg-muted/40 px-3 py-2 text-left text-sm text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                    onClick={() => sendMessage(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4 pb-2">
              {loadingMsgs && !localMessages.length
                ? Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className={`flex gap-3 ${i % 2 ? 'justify-end' : ''}`}>
                      <Skeleton className="h-10 w-48 rounded-2xl" />
                    </div>
                  ))
                : localMessages.map((msg) => (
                    <ChatMessage key={msg.id} message={msg} />
                  ))}
              {chatMutation.isPending && (
                <div className="flex gap-3">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10">
                    <Bot className="h-4 w-4 text-primary" />
                  </div>
                  <div className="bg-muted rounded-2xl rounded-bl-sm px-4 py-2.5">
                    <div className="flex gap-1">
                      <span className="h-2 w-2 rounded-full bg-muted-foreground/50 animate-bounce [animation-delay:0ms]" />
                      <span className="h-2 w-2 rounded-full bg-muted-foreground/50 animate-bounce [animation-delay:150ms]" />
                      <span className="h-2 w-2 rounded-full bg-muted-foreground/50 animate-bounce [animation-delay:300ms]" />
                    </div>
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          )}
        </ScrollArea>

        {/* Input */}
        <div className="border-t p-4">
          <div className="flex gap-2">
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask a question about your workforce…"
              className="resize-none min-h-[44px] max-h-32"
              rows={1}
            />
            <Button
              size="icon"
              onClick={() => sendMessage(input)}
              disabled={!input.trim() || chatMutation.isPending}
              className="shrink-0 h-11 w-11"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">
            Press <kbd className="rounded border px-1 font-mono text-[10px]">Enter</kbd> to send,{' '}
            <kbd className="rounded border px-1 font-mono text-[10px]">Shift+Enter</kbd> for new line.
          </p>
        </div>
      </div>

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete conversation?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently delete the conversation and all its messages.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={handleDeleteConversation}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
