import { api } from './client';
import type { LeadActivity } from '../types/lead';

export function getClientActivities(clientId: string) {
  return api<LeadActivity[]>(`/clients/${clientId}/activities`);
}
