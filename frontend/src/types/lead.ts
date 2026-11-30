import type { ClientWithContacts } from './client';

export type LeadStatus =
  | 'NEW'
  | 'RESEARCH_PENDING'
  | 'RESEARCH_COMPLETE'
  | 'DISCOVERY_SCHEDULED'
  | 'DISCOVERY_COMPLETE'
  | 'QUESTIONNAIRE_GENERATED'
  | 'QUESTIONNAIRE_SENT'
  | 'QUALIFIED'
  | 'DISQUALIFIED';

export type PipelineStage = 'LEAD' | 'CONTACT' | 'CLIENT' | 'ARCHIVED';
export type LeadArchiveOutcome = 'LOST' | 'SPAM';

export const PIPELINE_STAGE_LABELS: Record<PipelineStage, string> = {
  LEAD: 'Lead',
  CONTACT: 'Contact',
  CLIENT: 'Client',
  ARCHIVED: 'Archived',
};

export const LEAD_TAB_STATUSES = {
  needs_review: ['NEW'] as LeadStatus[],
  research: ['RESEARCH_PENDING'] as LeadStatus[],
  ready: [
    'RESEARCH_COMPLETE',
    'QUALIFIED',
    'DISCOVERY_SCHEDULED',
    'DISCOVERY_COMPLETE',
    'QUESTIONNAIRE_GENERATED',
    'QUESTIONNAIRE_SENT',
  ] as LeadStatus[],
  disqualified: ['DISQUALIFIED'] as LeadStatus[],
};

export type LeadTab = keyof typeof LEAD_TAB_STATUSES | 'all';

/** Human labels for research sub-status (Contact stage) */
export const LEAD_PIPELINE_LABELS: Record<LeadStatus, string> = {
  NEW: 'Needs review',
  RESEARCH_PENDING: 'Research',
  RESEARCH_COMPLETE: 'Ready to promote',
  DISCOVERY_SCHEDULED: 'Ready to promote',
  DISCOVERY_COMPLETE: 'Ready to promote',
  QUESTIONNAIRE_GENERATED: 'Ready to promote',
  QUESTIONNAIRE_SENT: 'Ready to promote',
  QUALIFIED: 'Ready to promote',
  DISQUALIFIED: 'Disqualified',
};

export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  NEW: 'New',
  RESEARCH_PENDING: 'Research Pending',
  RESEARCH_COMPLETE: 'Research Complete',
  DISCOVERY_SCHEDULED: 'Discovery Scheduled',
  DISCOVERY_COMPLETE: 'Discovery Complete',
  QUESTIONNAIRE_GENERATED: 'Questionnaire Generated',
  QUESTIONNAIRE_SENT: 'Questionnaire Sent',
  QUALIFIED: 'Qualified',
  DISQUALIFIED: 'Disqualified',
};

export function isLeadReady(status: LeadStatus): boolean {
  return LEAD_TAB_STATUSES.ready.includes(status);
}

export function formatLeadSource(source: string | null): string {
  if (!source) return '—';
  if (source === 'gmail-calcom') return 'cal.com';
  if (source === 'gmail') return 'Gmail';
  if (source === 'manual') return 'Manual';
  return source;
}

/** Primary label for list/detail badges — Mind-melt stage first */
export function formatLeadPipelineLabel(lead: {
  status: LeadStatus;
  pipelineStage: PipelineStage;
  archiveOutcome?: LeadArchiveOutcome | null;
}): string {
  if (lead.pipelineStage === 'ARCHIVED') {
    return lead.archiveOutcome === 'SPAM' ? 'Spam' : 'Lost';
  }
  if (lead.pipelineStage === 'CLIENT') {
    return 'Client (proposal)';
  }
  if (lead.pipelineStage === 'CONTACT') {
    return LEAD_PIPELINE_LABELS[lead.status] ?? 'Contact';
  }
  return 'Needs review';
}

export interface Lead {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  phone: string | null;
  website: string | null;
  source: string | null;
  status: LeadStatus;
  summary: string | null;
  leadScore: number | null;
  gmailMessageId: string | null;
  clientId: string | null;
  promotedAt: string | null;
  gmailThreadId: string | null;
  createdAt: string;
  updatedAt: string;
  pipelineStage: PipelineStage;
  archiveOutcome: LeadArchiveOutcome | null;
  acceptedAt: string | null;
  researchBrief?: ResearchRiskSummary | null;
  members?: { user: { id: string; name: string } }[];
  assignedTasks?: { assignee: { id: string; name: string } }[];
}

export type ResearchRiskLevel = 'CLEAR' | 'LOW' | 'ELEVATED' | 'HIGH' | 'SCAM';

export interface ResearchBrief {
  id: string;
  leadId: string;
  companySummary: string | null;
  services: string | null;
  competitors: string | null;
  opportunities: string | null;
  risks: string | null;
  riskLevel: ResearchRiskLevel | null;
  riskSummary: string | null;
  recommendedQuestions: string | null;
  rawMarkdown: string | null;
  createdAt: string;
}

export type ResearchRiskSummary = Pick<
  ResearchBrief,
  'riskLevel' | 'riskSummary' | 'risks'
>;

export interface DiscoveryAnalysis {
  id: string;
  meetingId: string;
  businessGoals: string | null;
  painPoints: string | null;
  currentMarketing: string | null;
  decisionMakers: string | null;
  budgetSignals: string | null;
  missingInformation: string | null;
  summary: string | null;
  rawAnalysis: string | null;
  createdAt: string;
}

export interface Meeting {
  id: string;
  leadId: string;
  title: string;
  scheduledAt: string | null;
  completedAt: string | null;
  transcript: string | null;
  recordingUrl: string | null;
  createdAt: string;
  analysis: DiscoveryAnalysis | null;
}

export type QuestionnaireStatus = 'DRAFT' | 'APPROVED' | 'SENT' | 'COMPLETED';

export interface Questionnaire {
  id: string;
  leadId: string;
  title: string;
  content: string;
  answers?: string | null;
  status: QuestionnaireStatus;
  completedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LeadActivity {
  id: string;
  leadId: string;
  type: string;
  title: string;
  description: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface LeadDuplicate {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  status: string;
  createdAt: string;
}

export interface LeadDetail extends Lead {
  client: ClientWithContacts | null;
  researchBrief: ResearchBrief | null;
  meetings: Meeting[];
  questionnaires: Questionnaire[];
  activities: LeadActivity[];
  possibleDuplicates?: LeadDuplicate[];
  members?: { id: string; userId: string; role: string; user: { id: string; name: string; email: string; role: string } }[];
  assignedTasks?: { id: string; title: string; assignee: { id: string; name: string } }[];
}

export function leadWorkers(lead: Lead): string {
  const names = [
    ...(lead.members?.map((m) => m.user.name) ?? []),
    ...(lead.assignedTasks?.map((t) => t.assignee.name) ?? []),
  ];
  return [...new Set(names)].join(', ') || '—';
}

export interface CreateLeadInput {
  companyName: string;
  contactName: string;
  email: string;
  phone?: string;
  website?: string;
  source?: string;
  summary?: string;
  leadScore?: number;
}

export type UpdateLeadInput = Partial<CreateLeadInput>;