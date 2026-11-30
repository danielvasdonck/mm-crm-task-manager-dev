import type { ClientEngagementStage, DocumentKind, DocumentSlot } from '@prisma/client';

export type WorkspaceFolderKey =
  | 'source'
  | 'analysis'
  | 'strategy'
  | 'proposal'
  | 'meetings'
  | 'work'
  | 'reporting'
  | 'admin';

export interface WorkspaceFolderStatus {
  key: WorkspaceFolderKey;
  label: string;
  tab: string;
  complete: boolean;
}

export interface ClientWorkspaceStatus {
  folders: WorkspaceFolderStatus[];
  completedCount: number;
  totalCount: number;
  nextIncomplete: WorkspaceFolderStatus | null;
}

type DocLike = {
  slot: DocumentSlot;
  mergeKey: string | null;
  kind: DocumentKind;
};

type AttachmentLike = { slot: DocumentSlot };

const FOLDER_DEFS: {
  key: WorkspaceFolderKey;
  label: string;
  tab: string;
}[] = [
  { key: 'source', label: '00 Source', tab: 'source' },
  { key: 'analysis', label: '01 Analysis', tab: 'analysis' },
  { key: 'strategy', label: '02 Strategy', tab: 'strategy' },
  { key: 'proposal', label: '03 Proposal', tab: 'proposal' },
  { key: 'meetings', label: '04 Meetings', tab: 'meetings' },
  { key: 'work', label: '05 Work', tab: 'work' },
  { key: 'reporting', label: '06 Reporting', tab: 'reporting' },
  { key: 'admin', label: '07 Admin', tab: 'admin' },
];

export function computeWorkspaceStatus(
  documents: DocLike[],
  attachments: AttachmentLike[] = [],
): ClientWorkspaceStatus {
  const hasDossier = documents.some((d) => d.mergeKey === 'research-dossier');
  const hasSourceFiles = attachments.some((a) => a.slot === 'SOURCE');

  const checks: Record<WorkspaceFolderKey, boolean> = {
    source: hasDossier || hasSourceFiles,
    analysis: documents.some((d) => d.mergeKey === 'discovery-analysis'),
    strategy: documents.some(
      (d) =>
        d.mergeKey === 'follow-up-questions' || d.mergeKey === 'scoping-brief',
    ),
    proposal: documents.some(
      (d) =>
        d.mergeKey === 'proposal-draft' ||
        (d.slot === 'PROPOSAL' && d.kind === 'PROPOSAL'),
    ),
    meetings: documents.some((d) => d.slot === 'MEETINGS'),
    work: documents.some(
      (d) =>
        d.mergeKey === 'work-plan' ||
        d.slot === 'WORK_DRAFT' ||
        d.slot === 'WORK_FINAL',
    ),
    reporting: documents.some((d) => d.slot === 'REPORTING'),
    admin: documents.some((d) => d.slot === 'ADMIN'),
  };

  const folders: WorkspaceFolderStatus[] = FOLDER_DEFS.map((def) => ({
    ...def,
    complete: checks[def.key],
  }));

  const completedCount = folders.filter((f) => f.complete).length;

  return {
    folders,
    completedCount,
    totalCount: folders.length,
    nextIncomplete: folders.find((f) => !f.complete) ?? null,
  };
}

/** Folders that matter for pre-sale vs post-sale */
export function relevantFolderCount(stage: ClientEngagementStage): number {
  if (stage === 'WON' || stage === 'CLOSED') return 8;
  return 5; // source → proposal + meetings
}