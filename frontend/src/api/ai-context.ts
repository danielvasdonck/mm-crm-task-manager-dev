import { api } from './client';
import type { AiContextPreview } from '../types/ai-context';

export function getLeadResearchContext(
  leadId: string,
  params?: { additionalContext?: string; fetchWebsite?: boolean },
) {
  const qs = new URLSearchParams();
  if (params?.additionalContext) qs.set('additionalContext', params.additionalContext);
  if (params?.fetchWebsite) qs.set('fetchWebsite', 'true');
  const query = qs.toString();
  return api<AiContextPreview>(
    `/leads/${leadId}/research/context${query ? `?${query}` : ''}`,
  );
}

export function getClientProposalContext(
  clientId: string,
  params?: { additionalContext?: string; scopeNotes?: string },
) {
  const qs = new URLSearchParams();
  if (params?.additionalContext) qs.set('additionalContext', params.additionalContext);
  if (params?.scopeNotes) qs.set('scopeNotes', params.scopeNotes);
  const query = qs.toString();
  return api<AiContextPreview>(
    `/clients/${clientId}/proposal/context${query ? `?${query}` : ''}`,
  );
}
