export type DocumentSlot =
  | 'SOURCE'
  | 'ANALYSIS'
  | 'STRATEGY'
  | 'PROPOSAL'
  | 'MEETINGS'
  | 'WORK_DRAFT'
  | 'WORK_FINAL'
  | 'REPORTING'
  | 'ADMIN';

export type DocumentKind =
  | 'RESEARCH_DOSSIER'
  | 'MEETING_NOTES'
  | 'FOLLOW_UP_QUESTIONS'
  | 'SITUATIONAL_ANALYSIS'
  | 'SCOPING_BRIEF'
  | 'PROPOSAL'
  | 'INTERACTION_LOG'
  | 'OTHER';

export const DOCUMENT_SLOT_LABELS: Record<DocumentSlot, string> = {
  SOURCE: '00 Source',
  ANALYSIS: '01 Analysis',
  STRATEGY: '02 Strategy',
  PROPOSAL: '03 Proposal',
  MEETINGS: '04 Meetings',
  WORK_DRAFT: '05 Work (draft)',
  WORK_FINAL: '05 Work (final)',
  REPORTING: '06 Reporting',
  ADMIN: '07 Admin',
};

export interface ClientDocument {
  id: string;
  clientId: string;
  leadId: string | null;
  slot: DocumentSlot;
  kind: DocumentKind;
  title: string;
  contentMarkdown: string | null;
  mergeKey: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDocumentInput {
  slot: DocumentSlot;
  kind?: DocumentKind;
  title: string;
  contentMarkdown?: string;
  mergeKey?: string;
}