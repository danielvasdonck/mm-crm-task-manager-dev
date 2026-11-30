import type { ClientEngagementStage } from '@prisma/client';
import {
  computeWorkspaceStatus,
  type WorkspaceFolderKey,
} from '../clients/workspace-status.util';
import type {
  PlaybookNextStep,
  PlaybookResponse,
  PlaybookStep,
} from './playbook.types';

type ClientLike = {
  id: string;
  name: string;
  engagementStage: ClientEngagementStage;
  documents: {
    slot: string;
    mergeKey: string | null;
    kind: string;
    contentMarkdown?: string | null;
  }[];
  attachments: { slot: string }[];
};

const PRE_SALE_ORDER: WorkspaceFolderKey[] = [
  'source',
  'meetings',
  'analysis',
  'strategy',
  'proposal',
];

const POST_SALE_ORDER: WorkspaceFolderKey[] = ['work', 'reporting', 'admin'];

function hasContent(docs: ClientLike['documents'], mergeKey: string): boolean {
  return docs.some((d) => d.mergeKey === mergeKey && d.contentMarkdown?.trim());
}

function hasMeetings(docs: ClientLike['documents']): boolean {
  return docs.some((d) => d.slot === 'MEETINGS' && d.contentMarkdown?.trim());
}

export function buildClientPlaybook(client: ClientLike): PlaybookResponse {
    const workspace = computeWorkspaceStatus(
        client.documents as Parameters<typeof computeWorkspaceStatus>[0],
        client.attachments as Parameters<typeof computeWorkspaceStatus>[1],
      );

  const isPostSale =
    client.engagementStage === 'WON' || client.engagementStage === 'CLOSED';

  const order = isPostSale
    ? [...PRE_SALE_ORDER, ...POST_SALE_ORDER]
    : PRE_SALE_ORDER;

  const blockers: string[] = [];
  const steps: PlaybookStep[] = [];

  const dossier = hasContent(client.documents, 'research-dossier');
  const meetings = hasMeetings(client.documents);
  const analysis = hasContent(client.documents, 'discovery-analysis');
  const followUp = hasContent(client.documents, 'follow-up-questions');
  const scoping = hasContent(client.documents, 'scoping-brief');
  const proposal =
    hasContent(client.documents, 'proposal-draft') ||
    client.documents.some(
      (d) => d.slot === 'PROPOSAL' && d.contentMarkdown?.trim(),
    );

  const folderComplete: Record<WorkspaceFolderKey, boolean> = {
    source:
      workspace.folders.find((f) => f.key === 'source')?.complete ?? false,
    meetings:
      workspace.folders.find((f) => f.key === 'meetings')?.complete ?? false,
    analysis:
      workspace.folders.find((f) => f.key === 'analysis')?.complete ?? false,
    strategy:
      workspace.folders.find((f) => f.key === 'strategy')?.complete ?? false,
    proposal:
      workspace.folders.find((f) => f.key === 'proposal')?.complete ?? false,
    work: workspace.folders.find((f) => f.key === 'work')?.complete ?? false,
    reporting:
      workspace.folders.find((f) => f.key === 'reporting')?.complete ?? false,
    admin: workspace.folders.find((f) => f.key === 'admin')?.complete ?? false,
  };

  for (const key of order) {
    const folder = workspace.folders.find((f) => f.key === key)!;
    const status: PlaybookStep['status'] = folderComplete[key]
      ? 'complete'
      : 'upcoming';

    steps.push({
      id: key,
      label: folder.label,
      status,
      tab: folder.tab,
    });
  }

  // Mark first incomplete as current; mark blocked if prerequisites missing
  let nextStep: PlaybookNextStep | null = null;

  if (!dossier) {
    blockers.push(
      'Research dossier required — promote from lead or add under Source',
    );
    markStep(steps, 'source', 'current');
    nextStep = {
      label: 'Add research dossier',
      description:
        'Promote the lead after research approval, or paste dossier in Source.',
      actionType: 'navigate',
      tab: 'source',
      blockers: [...blockers],
      canAct: true,
    };
  } else if (!meetings && !analysis) {
    markStep(steps, 'meetings', 'current');
    nextStep = {
      label: 'Add meeting notes',
      description:
        'Paste discovery call notes before generating situational analysis.',
      actionType: 'add_meeting_notes',
      tab: 'meetings',
      blockers: [],
      canAct: true,
    };
  } else if (!analysis) {
    markStep(steps, 'analysis', 'current');
    if (!meetings) blockers.push('Meeting notes required for analysis');
    nextStep = {
      label: 'Generate situational analysis',
      description: 'AI analysis uses dossier + meeting notes.',
      actionType: 'generate_analysis',
      tab: 'analysis',
      blockers: [...blockers],
      canAct: blockers.length === 0,
    };
  } else if (!followUp && !scoping) {
    markStep(steps, 'strategy', 'current');
    nextStep = {
      label: 'Generate follow-up questions or scoping brief',
      description:
        'Strategy folder needs follow-up questions and/or scoping brief.',
      actionType: 'generate_follow_up',
      tab: 'strategy',
      blockers: [],
      canAct: true,
    };
  } else if (!proposal && client.engagementStage === 'PROPOSAL') {
    markStep(steps, 'proposal', 'current');
    nextStep = {
      label: 'Generate proposal draft',
      description: 'Uses dossier, meetings, strategy docs, and attachments.',
      actionType: 'generate_proposal',
      tab: 'proposal',
      blockers: [],
      canAct: true,
    };
  } else if (isPostSale && !folderComplete.work) {
    markStep(steps, 'work', 'current');
    nextStep = {
      label: 'Generate work plan',
      description: 'Client is Won — seed delivery from the approved proposal.',
      actionType: 'generate_work_plan',
      tab: 'work',
      blockers: [],
      canAct: !!proposal,
    };
  } else if (isPostSale && !folderComplete.admin) {
    markStep(steps, 'admin', 'current');
    nextStep = {
      label: 'Generate admin pack',
      description:
        'SOW checklist, invoice schedule, and internal handoff from the won proposal.',
      actionType: 'generate_admin',
      tab: 'admin',
      blockers: [],
      canAct: !!proposal,
    };
  } else if (isPostSale && !folderComplete.reporting) {
    markStep(steps, 'reporting', 'current');
    nextStep = {
      label: 'Generate reporting summary',
      description: 'Summarize outcomes from work deliverables.',
      actionType: 'generate_reporting',
      tab: 'reporting',
      blockers: [],
      canAct: folderComplete.work,
    };
  } else {
    // All relevant folders done
    steps.forEach((s) => {
      if (
        s.status === 'upcoming' &&
        folderComplete[s.id as WorkspaceFolderKey]
      ) {
        s.status = 'complete';
      }
    });
    nextStep = {
      label: isPostSale ? 'Workspace complete' : 'Pre-sale workspace complete',
      description: isPostSale
        ? 'All delivery folders have content.'
        : 'Mark engagement Won/Lost when the proposal phase resolves.',
      actionType: client.engagementStage === 'PROPOSAL' ? 'mark_won' : 'none',
      tab: 'overview',
      blockers: [],
      canAct: client.engagementStage === 'PROPOSAL',
    };
  }

  const relevant = isPostSale ? order : PRE_SALE_ORDER;
  const done = relevant.filter((k) => folderComplete[k]).length;

  return {
    entityType: 'client',
    entityId: client.id,
    title: client.name,
    progressLabel: `${done}/${relevant.length}`,
    steps,
    nextStep,
    blockers,
  };
}

function markStep(
  steps: PlaybookStep[],
  id: string,
  status: PlaybookStep['status'],
) {
  const step = steps.find((s) => s.id === id);
  if (step && step.status !== 'complete') step.status = status;
}
