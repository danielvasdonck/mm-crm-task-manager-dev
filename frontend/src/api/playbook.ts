import { api } from './client';
import type { PlaybookResponse } from '../types/playbook';

export function getLeadPlaybook(leadId: string) {
  return api<PlaybookResponse>(`/leads/${leadId}/playbook`);
}

export function getClientPlaybook(clientId: string) {
  return api<PlaybookResponse>(`/clients/${clientId}/playbook`);
}

export type PlaybookQueueItem = {
  kind: 'lead' | 'client';
  id: string;
  title: string;
  playbook: PlaybookResponse;
};

export function getPlaybookQueue(limit = 10) {
  return api<PlaybookQueueItem[]>(`/playbook/queue?limit=${limit}`);
}