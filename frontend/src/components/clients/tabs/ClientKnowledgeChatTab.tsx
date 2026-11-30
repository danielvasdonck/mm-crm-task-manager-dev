import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  createKnowledgeThread,
  deleteKnowledgeThread,
  getKnowledgeStatus,
  getKnowledgeThread,
  listKnowledgeThreads,
  reindexClientKnowledge,
  sendKnowledgeMessage,
  type KnowledgeCitation,
  type KnowledgeThreadSummary,
} from '../../../api/knowledge';

type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: KnowledgeCitation[] | null;
  pending?: boolean;
};

type Props = {
  clientId: string;
  clientName: string;
};

const SUGGESTIONS = [
  'What did we cover in discovery?',
  'What are the budget signals?',
  'Summarize the proposal assumptions.',
  'Any recent intelligence signals I should act on?',
];

function sourceLabel(type: string) {
  return type.replace(/_/g, ' ').toLowerCase();
}

function formatThreadTitle(t: KnowledgeThreadSummary) {
  return t.title?.trim() || 'New chat';
}

function formatRelative(iso: string) {
  const d = new Date(iso);
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return d.toLocaleDateString();
}

export function ClientKnowledgeChatTab({ clientId, clientName }: Props) {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const threadId = searchParams.get('thread');

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [expandedCitations, setExpandedCitations] = useState<
    Record<string, boolean>
  >({});
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const creatingRef = useRef(false);

  const threadsQuery = useQuery({
    queryKey: ['knowledge-threads', clientId],
    queryFn: () => listKnowledgeThreads(clientId),
  });

  const statusQuery = useQuery({
    queryKey: ['knowledge-status', clientId],
    queryFn: () => getKnowledgeStatus(clientId),
    refetchInterval: 30_000,
  });

  const threadQuery = useQuery({
    queryKey: ['knowledge-thread', clientId, threadId],
    queryFn: () => getKnowledgeThread(clientId, threadId!),
    enabled: !!threadId,
  });

  useEffect(() => {
    if (!threadQuery.data) return;
    setMessages(
      threadQuery.data.messages.map((m) => ({
        id: m.id,
        role: m.role as 'user' | 'assistant',
        content: m.content,
        citations: (m.citations as KnowledgeCitation[] | null) ?? undefined,
      })),
    );
    setExpandedCitations({});
  }, [threadQuery.data]);

  useEffect(() => {
    if (threadId) return;
    setMessages([]);
    setExpandedCitations({});
  }, [threadId]);

  const reindexMut = useMutation({
    mutationFn: () => reindexClientKnowledge(clientId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['knowledge-status', clientId],
      });
    },
  });

  const createMut = useMutation({
    mutationFn: () => createKnowledgeThread(clientId),
    onSuccess: (thread) => {
      queryClient.invalidateQueries({
        queryKey: ['knowledge-threads', clientId],
      });
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', 'knowledge');
        next.set('thread', thread.id);
        return next;
      });
      setMessages([]);
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteKnowledgeThread(clientId, id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({
        queryKey: ['knowledge-threads', clientId],
      });
      if (threadId === id) {
        setSearchParams((prev) => {
          const next = new URLSearchParams(prev);
          next.set('tab', 'knowledge');
          next.delete('thread');
          return next;
        });
        setMessages([]);
      }
    },
  });

  const chatMut = useMutation({
    mutationFn: async ({
      activeThreadId,
      message,
    }: {
      activeThreadId: string;
      message: string;
    }) => sendKnowledgeMessage(clientId, activeThreadId, message),
    onSuccess: (result) => {
      setMessages((prev) => {
        const withoutPending = prev.filter((m) => !m.pending);
        const hasUser = withoutPending.some(
          (m) => m.id === result.userMessage.id,
        );
        return [
          ...(hasUser
            ? withoutPending
            : [
                ...withoutPending.filter((m) => m.role !== 'user' || m.content !== result.userMessage.content),
                {
                  id: result.userMessage.id,
                  role: 'user' as const,
                  content: result.userMessage.content,
                },
              ]),
          {
            id: result.assistantMessage.id,
            role: 'assistant' as const,
            content: result.assistantMessage.content,
            citations:
              (result.assistantMessage.citations as KnowledgeCitation[]) ??
              [],
          },
        ].filter(
          (m, i, arr) =>
            // dedupe if optimistic user already present
            arr.findIndex((x) => x.id === m.id) === i ||
            m.role === 'assistant',
        );
      });
      // simpler replace: drop pending, keep optimistic user, append assistant
      setMessages((prev) => {
        const withoutPending = prev.filter((m) => !m.pending);
        // replace last optimistic user id with server id if needed
        const next = withoutPending.map((m) =>
          m.role === 'user' && m.content === result.userMessage.content
            ? {
                ...m,
                id: result.userMessage.id,
              }
            : m,
        );
        const already = next.some((m) => m.id === result.assistantMessage.id);
        if (already) return next;
        return [
          ...next,
          {
            id: result.assistantMessage.id,
            role: 'assistant' as const,
            content: result.assistantMessage.content,
            citations:
              (result.assistantMessage.citations as KnowledgeCitation[]) ??
              [],
          },
        ];
      });
      queryClient.invalidateQueries({
        queryKey: ['knowledge-threads', clientId],
      });
      queryClient.invalidateQueries({
        queryKey: ['knowledge-thread', clientId, result.thread.id],
      });
    },
    onError: () => {
      setMessages((prev) => prev.filter((m) => !m.pending));
    },
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, chatMut.isPending]);

  async function ensureThread(): Promise<string> {
    if (threadId) return threadId;
    if (creatingRef.current) {
      // wait briefly for in-flight create
      await new Promise((r) => setTimeout(r, 300));
      const params = new URLSearchParams(window.location.search);
      const id = params.get('thread');
      if (id) return id;
    }
    creatingRef.current = true;
    try {
      const thread = await createKnowledgeThread(clientId);
      queryClient.invalidateQueries({
        queryKey: ['knowledge-threads', clientId],
      });
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', 'knowledge');
        next.set('thread', thread.id);
        return next;
      });
      return thread.id;
    } finally {
      creatingRef.current = false;
    }
  }

  async function send(message: string) {
    const trimmed = message.trim();
    if (!trimmed || chatMut.isPending) return;

    setMessages((prev) => [
      ...prev,
      { id: crypto.randomUUID(), role: 'user', content: trimmed },
      {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: '',
        pending: true,
      },
    ]);
    setInput('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';

    try {
      const activeThreadId = await ensureThread();
      chatMut.mutate({ activeThreadId, message: trimmed });
    } catch {
      setMessages((prev) => prev.filter((m) => !m.pending));
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void send(input);
    }
  }

  function onInputChange(value: string) {
    setInput(value);
    const el = textareaRef.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
    }
  }

  function selectThread(id: string) {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('tab', 'knowledge');
      next.set('thread', id);
      return next;
    });
  }

  function newChat() {
    createMut.mutate();
  }

  const threads = threadsQuery.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-mm-border pb-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-mm-muted">
            Client workspace
          </p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-mm-text">
            Ask about {clientName}
          </h2>
          <p className="mt-1 max-w-xl text-sm text-mm-muted">
            Answers are grounded in this client&apos;s research, meetings,
            deliverables, and intelligence — with sources.
          </p>
        </div>
        <button
          type="button"
          onClick={() => reindexMut.mutate()}
          disabled={reindexMut.isPending}
          className="rounded-md border border-mm-border bg-mm-surface px-3 py-2 text-sm font-medium text-mm-text transition-colors hover:bg-mm-bg disabled:opacity-50"
        >
          {reindexMut.isPending ? 'Indexing…' : 'Reindex corpus'}
        </button>
      </header>

      {statusQuery.data && (
        <p
          className={[
            'text-xs',
            statusQuery.data.stale ? 'text-amber-700' : 'text-mm-muted',
          ].join(' ')}
        >
          {statusQuery.data.stale
            ? 'Index may be stale — reindex recommended (auto-refresh runs ~5s after uploads).'
            : `Index fresh · ${statusQuery.data.sources} sources · last indexed ${
                statusQuery.data.indexedAt
                  ? new Date(statusQuery.data.indexedAt).toLocaleString()
                  : 'never'
              }`}
        </p>
      )}

      {reindexMut.isSuccess && (
        <p className="text-xs text-mm-muted">
          Ready — {reindexMut.data.sources} sources · {reindexMut.data.chunks}{' '}
          chunks in Qdrant
        </p>
      )}
      {reindexMut.isError && (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          Reindex failed. Check Qdrant is running and OpenAI embedding keys are
          set.
        </p>
      )}

      <div className="grid min-h-[32rem] gap-4 lg:grid-cols-[240px_1fr]">
        {/* Thread sidebar */}
        <aside className="flex flex-col rounded-2xl border border-mm-border bg-mm-surface">
          <div className="flex items-center justify-between border-b border-mm-border px-3 py-3">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-mm-muted">
              Chats
            </p>
            <button
              type="button"
              onClick={newChat}
              disabled={createMut.isPending}
              className="rounded-md bg-mm-text px-2.5 py-1 text-xs font-medium text-white disabled:opacity-50"
            >
              New
            </button>
          </div>
          <ul className="flex-1 overflow-y-auto p-2">
            {threads.length === 0 && (
              <li className="px-2 py-6 text-center text-xs text-mm-muted">
                No saved chats yet
              </li>
            )}
            {threads.map((t) => {
              const active = t.id === threadId;
              return (
                <li key={t.id} className="group mb-0.5 flex items-stretch gap-1">
                  <button
                    type="button"
                    onClick={() => selectThread(t.id)}
                    className={[
                      'min-w-0 flex-1 rounded-lg px-2.5 py-2 text-left transition-colors',
                      active
                        ? 'bg-mm-bg text-mm-text'
                        : 'text-mm-muted hover:bg-mm-bg hover:text-mm-text',
                    ].join(' ')}
                  >
                    <p className="truncate text-sm font-medium">
                      {formatThreadTitle(t)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-mm-muted">
                      {formatRelative(t.updatedAt)}
                    </p>
                  </button>
                  <button
                    type="button"
                    title="Delete chat"
                    onClick={() => {
                      if (confirm('Delete this chat?')) deleteMut.mutate(t.id);
                    }}
                    className="shrink-0 rounded-md px-1.5 text-xs text-mm-muted opacity-0 hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"
                  >
                    ×
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Chat panel */}
        <div
          className="relative flex min-h-[32rem] flex-col overflow-hidden rounded-2xl border border-mm-border bg-mm-surface shadow-[0_1px_0_rgba(10,10,10,0.03)]"
          style={{
            backgroundImage:
              'radial-gradient(ellipse 80% 50% at 50% -10%, rgba(10,10,10,0.04), transparent 55%)',
          }}
        >
          <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
            {messages.length === 0 && !threadQuery.isLoading && (
              <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center py-8">
                <div className="text-center">
                  <p className="text-2xl font-semibold tracking-tight text-mm-text">
                    {clientName}
                  </p>
                  <p className="mt-2 text-sm text-mm-muted">
                    Search the indexed knowledge for this account.
                  </p>
                </div>
                <div className="mt-8 grid gap-2 sm:grid-cols-2">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void send(s)}
                      disabled={chatMut.isPending}
                      className="rounded-xl border border-mm-border bg-white/80 px-4 py-3 text-left text-sm text-mm-text transition-all hover:border-neutral-400 hover:bg-white disabled:opacity-50"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => (
              <div
                key={m.id}
                className={[
                  'flex w-full',
                  m.role === 'user' ? 'justify-end' : 'justify-start',
                ].join(' ')}
              >
                <div className="max-w-[min(100%,40rem)]">
                  <p
                    className={[
                      'mb-1.5 text-[11px] font-medium uppercase tracking-[0.14em]',
                      m.role === 'user'
                        ? 'text-right text-mm-muted'
                        : 'text-mm-muted',
                    ].join(' ')}
                  >
                    {m.role === 'user' ? 'You' : 'Knowledge'}
                  </p>

                  {m.pending ? (
                    <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-md border border-mm-border bg-white px-4 py-3">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-neutral-400" />
                      <span
                        className="h-1.5 w-1.5 animate-pulse rounded-full bg-neutral-400"
                        style={{ animationDelay: '120ms' }}
                      />
                      <span
                        className="h-1.5 w-1.5 animate-pulse rounded-full bg-neutral-400"
                        style={{ animationDelay: '240ms' }}
                      />
                    </div>
                  ) : (
                    <div
                      className={[
                        'px-4 py-3 text-[15px] leading-relaxed',
                        m.role === 'user'
                          ? 'rounded-2xl rounded-tr-md bg-mm-text text-white'
                          : 'rounded-2xl rounded-tl-md border border-mm-border bg-white text-mm-text',
                      ].join(' ')}
                    >
                      <p className="whitespace-pre-wrap">{m.content}</p>

                      {m.citations && m.citations.length > 0 && (
                        <div className="mt-4 border-t border-mm-border/70 pt-3">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedCitations((prev) => ({
                                ...prev,
                                [m.id]: !prev[m.id],
                              }))
                            }
                            className="flex w-full items-center justify-between text-left text-xs font-medium text-mm-muted hover:text-mm-text"
                          >
                            <span>
                              {m.citations.length} source
                              {m.citations.length === 1 ? '' : 's'}
                            </span>
                            <span className="tabular-nums">
                              {expandedCitations[m.id] ? 'Hide' : 'Show'}
                            </span>
                          </button>

                          {expandedCitations[m.id] && (
                            <ul className="mt-3 space-y-2">
                              {m.citations.map((c, i) => (
                                <li
                                  key={`${c.sourceId}-${i}`}
                                  className="border-l-2 border-neutral-300 pl-3"
                                >
                                  <p className="text-xs font-medium text-mm-text">
                                    {c.title}
                                    <span className="ml-1.5 font-normal text-mm-muted">
                                      {sourceLabel(c.sourceType)}
                                    </span>
                                  </p>
                                  <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-mm-muted">
                                    {c.excerpt}
                                  </p>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {chatMut.isError && (
              <p className="mx-auto max-w-md rounded-md border border-red-200 bg-red-50 px-3 py-2 text-center text-sm text-red-700">
                Couldn&apos;t answer. Reindex the corpus and try again.
              </p>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={onSubmit}
            className="border-t border-mm-border bg-white/90 px-4 py-3 backdrop-blur-sm sm:px-5"
          >
            <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-xl border border-mm-border bg-mm-bg px-3 py-2 focus-within:border-neutral-400">
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => onInputChange(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder={`Ask anything about ${clientName}…`}
                disabled={chatMut.isPending}
                className="max-h-40 min-h-[2.5rem] min-w-0 flex-1 resize-none bg-transparent py-2 text-sm text-mm-text outline-none placeholder:text-mm-muted disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={chatMut.isPending || !input.trim()}
                className="mb-0.5 shrink-0 rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-40"
              >
                Ask
              </button>
            </div>
            <p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-mm-muted">
              Enter to send · chats are saved per user · scoped to this client
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}