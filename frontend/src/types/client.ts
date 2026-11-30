import type { Contact } from './contact';
import type { LeadActivity, LeadArchiveOutcome, LeadStatus, PipelineStage, ResearchRiskSummary } from './lead';
import type { ClientDocument } from './document';
import type { Deal } from './deal';
import type { ClientWorkspaceStatus } from './workspace';

export type ClientEngagementStage = 'PROPOSAL' | 'WON' | 'LOST' | 'CLOSED';

export const CLIENT_ENGAGEMENT_LABELS: Record<ClientEngagementStage, string> = {
  PROPOSAL: 'Developing proposal',
  WON: 'Won',
  LOST: 'Lost',
  CLOSED: 'Closed',
};

export interface SourceLeadSummary {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  status: LeadStatus;
  pipelineStage: PipelineStage;
  archiveOutcome: LeadArchiveOutcome | null;
  source: string | null;
  createdAt: string;
  researchBrief?: ResearchRiskSummary | null;
  activities?: LeadActivity[];
}

export interface Client {
  id: string;
  name: string;
  industry: string | null;
  website: string | null;
  accountManagerId: string | null;
  engagementStage: ClientEngagementStage;
  createdAt: string;
  updatedAt: string;
  lastActivityAt?: string;
  sourceLead?: SourceLeadSummary | null;
  workspace?: ClientWorkspaceStatus;
}

export interface ClientWithContacts extends Client {
  contacts: Contact[];
  sourceLead: SourceLeadSummary | null;
  documents?: ClientDocument[];
  deals?: Deal[];
}

export interface CreateClientInput {
  name: string;
  industry?: string;
  website?: string;
}

export interface UpdateClientInput extends Partial<CreateClientInput> {
  engagementStage?: ClientEngagementStage;
}