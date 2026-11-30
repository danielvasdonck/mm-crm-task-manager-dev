import { api } from './client';

export type KnowledgeCitation = {
  title: string;
  sourceType: string;
  sourceId: string;
  excerpt: string;
  score: number;
  sectionTitle?: string | null;
};

export type KnowledgeChatResult = {
  answer: string;
  citations: KnowledgeCitation[];
};

export type KnowledgeThreadSummary = {
  id: string;
  title: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: { messages: number };
};

export type KnowledgeThreadMessage = {
  id: string;
  role: string;
  content: string;
  citations?: KnowledgeCitation[] | null;
  createdAt: string;
};

export type KnowledgeThread = KnowledgeThreadSummary & {
  messages: KnowledgeThreadMessage[];
};

export type KnowledgeIndexStatus = {
  indexedAt: string | null;
  corpusUpdatedAt: string | null;
  stale: boolean;
  sources: number;
};

export function reindexClientKnowledge(clientId: string) {
  return api<{ sources: number; chunks: number; indexedAt: string }>(
    `/clients/${clientId}/knowledge/reindex`,
    { method: 'POST' },
  );
}

export function getKnowledgeStatus(clientId: string) {
  return api<KnowledgeIndexStatus>(`/clients/${clientId}/knowledge/status`);
}

export function listKnowledgeThreads(clientId: string) {
  return api<KnowledgeThreadSummary[]>(
    `/clients/${clientId}/knowledge/threads`,
  );
}

export function createKnowledgeThread(clientId: string) {
  return api<KnowledgeThreadSummary>(
    `/clients/${clientId}/knowledge/threads`,
    { method: 'POST' },
  );
}

export function getKnowledgeThread(clientId: string, threadId: string) {
  return api<KnowledgeThread>(
    `/clients/${clientId}/knowledge/threads/${threadId}`,
  );
}

export function deleteKnowledgeThread(clientId: string, threadId: string) {
  return api<{ ok: boolean }>(
    `/clients/${clientId}/knowledge/threads/${threadId}`,
    { method: 'DELETE' },
  );
}

export function sendKnowledgeMessage(
  clientId: string,
  threadId: string,
  message: string,
) {
  return api<{
    thread: { id: string; title: string | null; updatedAt: string };
    userMessage: KnowledgeThreadMessage;
    assistantMessage: KnowledgeThreadMessage;
  }>(`/clients/${clientId}/knowledge/threads/${threadId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ message }),
  });
}
