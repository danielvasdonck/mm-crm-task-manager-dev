import { api } from './client';

export type LeadMember = {
  id: string;
  leadId: string;
  userId: string;
  role: 'OWNER' | 'CONTRIBUTOR';
  user: { id: string; name: string; email: string; role: string };
};

export function getLeadMembers(leadId: string) {
  return api<LeadMember[]>(`/leads/${leadId}/members`);
}

export function addLeadMember(
  leadId: string,
  userId: string,
  role?: 'OWNER' | 'CONTRIBUTOR',
) {
  return api<LeadMember>(`/leads/${leadId}/members`, {
    method: 'POST',
    body: JSON.stringify({ userId, role }),
  });
}

export function removeLeadMember(leadId: string, userId: string) {
  return api<{ removed: boolean }>(`/leads/${leadId}/members/${userId}`, {
    method: 'DELETE',
  });
}
