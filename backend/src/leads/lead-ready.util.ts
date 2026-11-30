import { LeadStatus } from '@prisma/client';

const READY_STATUSES: LeadStatus[] = [
  LeadStatus.RESEARCH_COMPLETE,
  LeadStatus.QUALIFIED,
  LeadStatus.DISCOVERY_SCHEDULED,
  LeadStatus.DISCOVERY_COMPLETE,
  LeadStatus.QUESTIONNAIRE_GENERATED,
  LeadStatus.QUESTIONNAIRE_SENT,
];

export function isLeadReady(status: LeadStatus): boolean {
  return READY_STATUSES.includes(status);
}
