import { api } from './client';
import { runAiJob } from './ai-jobs';
import type { ClientDocument, CreateDocumentInput, DocumentSlot } from '../types/document';

export function getClientDocuments(clientId: string, slot?: DocumentSlot) {
  const qs = slot ? `?slot=${slot}` : '';
  return api<ClientDocument[]>(`/clients/${clientId}/documents${qs}`);
}

export function createClientDocument(clientId: string, data: CreateDocumentInput) {
  return api<ClientDocument>(`/clients/${clientId}/documents`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function generateClientAdminPack(
    clientId: string,
    data?: { teamNotes?: string; additionalContext?: string },
  ) {
    return runAiJob<{ title: string; content: string; documentId: string }>(
      `/clients/${clientId}/admin-pack/generate`,
      { body: JSON.stringify(data ?? {}) },
    );
  }

export function updateDocument(id: string, data: Partial<CreateDocumentInput>) {
  return api<ClientDocument>(`/documents/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

type GenerateContext = { additionalContext?: string };

export function generateClientFollowUpQuestions(
  clientId: string,
  data: {
    meetingDocumentId?: string;
    meetingSummary?: string;
    meetingTitle?: string;
  } & GenerateContext,
) {
  return runAiJob<{ title: string; content: string; documentId?: string }>(
    `/clients/${clientId}/follow-up-questions/generate`,
    { body: JSON.stringify(data) },
  );
}

export function generateClientScopingBrief(
  clientId: string,
  data?: { teamNotes?: string; additionalContext?: string },
) {
  return runAiJob<{ title: string; content: string; documentId: string }>(
    `/clients/${clientId}/scoping-brief/generate`,
    { body: JSON.stringify(data ?? {}) },
  );
}

export function generateClientAnalysis(
  clientId: string,
  data?: {
    meetingDocumentId?: string;
    meetingSummary?: string;
    meetingTitle?: string;
    additionalContext?: string;
  },
) {
  return runAiJob<{ title: string; content: string; documentId: string }>(
    `/clients/${clientId}/analysis/generate`,
    { body: JSON.stringify(data ?? {}) },
  );
}

export function generateClientWorkPlan(
    clientId: string,
    data?: { teamNotes?: string; additionalContext?: string },
  ) {
    return runAiJob<{ title: string; content: string; documentId: string }>(
      `/clients/${clientId}/work-plan/generate`,
      { body: JSON.stringify(data ?? {}) },
    );
  }

  export function generateClientReportingSummary(
    clientId: string,
    data?: { teamNotes?: string; additionalContext?: string },
  ) {
    return runAiJob<{ title: string; content: string; documentId: string }>(
      `/clients/${clientId}/reporting-summary/generate`,
      { body: JSON.stringify(data ?? {}) },
    );
  }

export function generateClientProposal(
  clientId: string,
  data?: { scopeNotes?: string } & GenerateContext,
) {
  return runAiJob<{ title: string; content: string; documentId: string }>(
    `/clients/${clientId}/proposal/generate`,
    { body: JSON.stringify(data ?? {}) },
  );
}

export function deleteDocument(id: string) {
  return api<ClientDocument>(`/documents/${id}`, { method: 'DELETE' });
}