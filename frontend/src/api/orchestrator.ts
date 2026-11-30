import { api } from './client';

export type ReviewQueueItem = {
  task: {
    id: string;
    title: string;
    description: string | null;
    type: string;
    status: string;
    priority: string;
    dueDate: string | null;
    createdAt: string;
  };
  entity: {
    kind: 'lead' | 'client';
    id: string;
    name: string;
  };
  artifact: {
    kind: 'document' | 'research' | 'analysis' | 'questionnaire';
    id: string;
    title: string;
    content: string | null;
    reviewStatus: string;
    tab?: string;
  } | null;
};

export function getReviewQueue() {
  return api<ReviewQueueItem[]>('/orchestrator/review-queue');
}

export function approveResearch(leadId: string) {
  return api<{ ok: boolean; briefId: string }>(
    `/orchestrator/research/${leadId}/approve`,
    { method: 'POST' },
  );
}

export function approveDocument(documentId: string) {
  return api<{ ok: boolean; documentId: string }>(
    `/orchestrator/documents/${documentId}/approve`,
    { method: 'POST' },
  );
}

export function approveAnalysis(analysisId: string) {
  return api<{ ok: boolean; analysisId: string }>(
    `/orchestrator/analysis/${analysisId}/approve`,
    { method: 'POST' },
  );
}

export function approveQuestionnaire(questionnaireId: string) {
  return api<{ ok: boolean; questionnaireId: string }>(
    `/orchestrator/questionnaires/${questionnaireId}/approve`,
    { method: 'POST' },
  );
}

export function approveFollowUp(leadId: string, questionnaireId?: string) {
  return api<{ ok: boolean }>(`/orchestrator/follow-up/${leadId}/approve`, {
    method: 'POST',
    body: JSON.stringify({ questionnaireId }),
  });
}

export function completeReviewTask(taskId: string) {
  return api(`/tasks/${taskId}/complete`, { method: 'PATCH' });
}
