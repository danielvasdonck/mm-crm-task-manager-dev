import { api } from './client';
import { runAiJob } from './ai-jobs';
import type {
  CreateLeadInput,
  Lead,
  LeadDetail,
  LeadDuplicate,
  LeadStatus,
  UpdateLeadInput,
  DiscoveryAnalysis,
  Questionnaire,
} from '../types/lead';
import type { ClientWithContacts } from '../types/client';

export type { LeadDuplicate };
export function getLeads(params?: { status?: LeadStatus; search?: string }) {
  const qs = new URLSearchParams();
  if (params?.status) qs.set('status', params.status);
  if (params?.search) qs.set('search', params.search);
  const query = qs.toString();
  return api<Lead[]>(`/leads${query ? `?${query}` : ''}`);
}

export type IntakeStructureResult = {
  lead: Lead;
  structure: {
    companyName: string;
    contactName: string;
    email: string;
    phone: string | null;
    website: string | null;
    summary: string;
    intakeFlags: string[];
    preliminaryRisk: 'clear' | 'review' | 'spam';
    preliminaryRiskSummary: string;
    suggestedLeadScore: number;
  };
};

export function structureLeadIntake(id: string, apply = true) {
  return api<IntakeStructureResult>(`/leads/${id}/intake/structure`, {
    method: 'POST',
    body: JSON.stringify({ apply }),
  });
}

export function getLead(id: string) {
  return api<LeadDetail>(`/leads/${id}`);
}

export function createLead(data: CreateLeadInput) {
  return api<{ lead: Lead; possibleDuplicates: LeadDuplicate[] }>('/leads', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export function updateLead(id: string, data: UpdateLeadInput) {
  return api<Lead>(`/leads/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
}

export function approveLead(id: string) {
  return api<Lead>(`/leads/${id}/approve`, { method: 'POST' });
}

export function disqualifyLead(id: string, options?: { reason?: string; outcome?: 'lost' | 'spam' }) {
  return api<Lead>(`/leads/${id}/disqualify`, {
    method: 'POST',
    body: JSON.stringify({
      reason: options?.reason,
      outcome: options?.outcome ?? 'lost',
    }),
  });
}

export function generateFollowUpQuestions(
  leadId: string,
  data: {
    meetingSummary?: string;
    meetingTitle?: string;
    additionalContext?: string;
  },
) {
  return runAiJob<{ title: string; content: string }>(
    `/leads/${leadId}/follow-up-questions/generate`,
    { body: JSON.stringify(data) },
  );
}

export function generateResearch(
  leadId: string,
  data?: { additionalContext?: string },
) {
  return runAiJob(`/leads/${leadId}/research/generate`, {
    body: JSON.stringify(data ?? {}),
  });
}

export function updateResearchBrief(
  leadId: string,
  data: { rawMarkdown?: string },
) {
  return api(`/leads/${leadId}/research-brief`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}


export function getLeadDuplicates(email: string, excludeId?: string) {
  const qs = new URLSearchParams({ email });
  if (excludeId) qs.set('excludeId', excludeId);
  return api<LeadDuplicate[]>(`/leads/duplicates?${qs}`);
}

export function updateQuestionnaire(
  id: string,
  data: {
    title?: string;
    content?: string;
    answers?: string;
    markComplete?: boolean;
  },
) {
  return api<Questionnaire>(`/questionnaires/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export function approveResearch(leadId: string) {
  return api(`/leads/${leadId}/research/approve`, { method: 'POST' });
}

export function generateLeadAnalysis(
  leadId: string,
  data?: {
    meetingSummary?: string;
    meetingTitle?: string;
    additionalContext?: string;
  },
) {
  return runAiJob<{ title: string; content: string; meetingId?: string; documentId?: string }>(
    `/leads/${leadId}/analysis/generate`,
    { body: JSON.stringify(data ?? {}) },
  );
}
export function updateDiscoveryAnalysis(
  id: string,
  data: { contentMarkdown: string },
) {
  return api<DiscoveryAnalysis>(`/analysis/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}
export function generateQuestionnaire(leadId: string) {
  return runAiJob<Questionnaire>(`/leads/${leadId}/questionnaires/generate`);
}
export function approveQuestionnaire(id: string) {
  return api<Questionnaire>(`/questionnaires/${id}/approve`, { method: 'PATCH' });
}
export function markQuestionnaireSent(id: string) {
  return api<Questionnaire>(`/questionnaires/${id}/send`, { method: 'PATCH' });
}

export function promoteLead(id: string) {
  return api<{ lead: Lead; client: ClientWithContacts }>(`/leads/${id}/promote`, {
    method: 'POST',
  });
}