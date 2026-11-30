import {
  DocumentReviewStatus,
  LeadStatus,
  PipelineStage,
  QuestionnaireStatus,
} from '@prisma/client';
import { getMissingIntakeFields } from '../leads/lead-intake.util';
import type { PlaybookNextStep, PlaybookResponse, PlaybookStep } from './playbook.types';

type LeadLike = {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  website: string | null;
  status: LeadStatus;
  pipelineStage: PipelineStage;
  clientId: string | null;
  researchBrief: {
    id: string;
    rawMarkdown?: string | null;
    reviewStatus?: DocumentReviewStatus;
  } | null;
  meetings: {
    id: string;
    transcript: string | null;
    completedAt: Date | null;
    analysis: {
      id: string;
      rawAnalysis: string | null;
      summary: string | null;
      reviewStatus: DocumentReviewStatus;
    } | null;
  }[];
  questionnaires: {
    id: string;
    title: string;
    content: string;
    status: QuestionnaireStatus;
    createdAt: Date;
  }[];
};

function latestMeetingWithTranscript(meetings: LeadLike['meetings']) {
  return meetings.find((m) => m.transcript?.trim()) ?? null;
}

function latestAnalysisMeeting(meetings: LeadLike['meetings']) {
  return meetings.find((m) => m.analysis?.rawAnalysis?.trim() || m.analysis?.summary?.trim()) ?? null;
}

function latestQuestionnaire(questionnaires: LeadLike['questionnaires']) {
  return questionnaires[0] ?? null;
}

function researchApproved(lead: LeadLike): boolean {
  if (!lead.researchBrief) return false;
  return lead.status !== LeadStatus.RESEARCH_PENDING;
}

function hasFormalQuestionnaire(lead: LeadLike): boolean {
  return (
    lead.status === LeadStatus.QUESTIONNAIRE_GENERATED ||
    lead.status === LeadStatus.QUESTIONNAIRE_SENT ||
    lead.status === LeadStatus.QUALIFIED
  );
}

function canPromote(lead: LeadLike): boolean {
  return (
    lead.status === LeadStatus.QUESTIONNAIRE_SENT ||
    lead.status === LeadStatus.QUALIFIED
  );
}

export function buildLeadPlaybook(lead: LeadLike): PlaybookResponse {
  const blockers: string[] = [];
  const steps: PlaybookStep[] = [
    { id: 'intake', label: 'Intake', status: 'upcoming' },
    { id: 'accept', label: 'Accept lead', status: 'upcoming' },
    { id: 'research', label: 'Research', status: 'upcoming' },
    { id: 'approve', label: 'Approve research', status: 'upcoming' },
    { id: 'meeting', label: 'Discovery meeting', status: 'upcoming', tab: 'discovery' },
    { id: 'analysis', label: 'Situational analysis', status: 'upcoming', tab: 'discovery' },
    { id: 'approve-analysis', label: 'Approve analysis', status: 'upcoming', tab: 'discovery' },
    { id: 'follow-up', label: 'Follow-up questions', status: 'upcoming', tab: 'discovery' },
    { id: 'questionnaire', label: 'Questionnaire', status: 'upcoming', tab: 'discovery' },
    { id: 'send', label: 'Send questionnaire', status: 'upcoming', tab: 'discovery' },
    { id: 'promote', label: 'Promote to client', status: 'upcoming' },
  ];

  const missingIntake = getMissingIntakeFields(lead);
  const intakeDone = missingIntake.length === 0;
  const isLead = lead.pipelineStage === PipelineStage.LEAD;
  const isContact = lead.pipelineStage === PipelineStage.CONTACT;
  const isClient = lead.pipelineStage === PipelineStage.CLIENT;
  const hasResearch = !!lead.researchBrief;
  const meeting = latestMeetingWithTranscript(lead.meetings);
  const analysisMeeting = latestAnalysisMeeting(lead.meetings);
  const analysis = analysisMeeting?.analysis ?? null;
  const questionnaire = latestQuestionnaire(lead.questionnaires);
  const approved = researchApproved(lead);

  if (intakeDone) steps.find((s) => s.id === 'intake')!.status = 'complete';
  else {
    steps.find((s) => s.id === 'intake')!.status = 'current';
    blockers.push(`Complete intake: ${missingIntake.join(', ')}`);
  }

  if (isClient) {
    steps.forEach((s) => (s.status = 'complete'));
    return {
      entityType: 'lead',
      entityId: lead.id,
      title: lead.companyName,
      progressLabel: `${steps.length}/${steps.length}`,
      steps,
      nextStep: {
        label: 'Open client workspace',
        description: 'Lead promoted — continue in client directory.',
        actionType: 'navigate',
        href: `/clients/${lead.clientId}`,
        blockers: [],
        canAct: !!lead.clientId,
      },
      blockers: [],
    };
  }

  if (!isLead && intakeDone) {
    steps.find((s) => s.id === 'accept')!.status = 'complete';
  } else if (isLead && intakeDone) {
    steps.find((s) => s.id === 'accept')!.status = 'current';
  }

  if (hasResearch) {
    steps.find((s) => s.id === 'research')!.status = 'complete';
  } else if (isContact && intakeDone) {
    steps.find((s) => s.id === 'research')!.status = 'current';
  }

  if (approved) {
    steps.find((s) => s.id === 'approve')!.status = 'complete';
  } else if (hasResearch) {
    steps.find((s) => s.id === 'approve')!.status = 'current';
  }

  if (meeting) {
    steps.find((s) => s.id === 'meeting')!.status = 'complete';
  } else if (approved && isContact) {
    steps.find((s) => s.id === 'meeting')!.status = 'current';
  }

  if (analysis) {
    steps.find((s) => s.id === 'analysis')!.status = 'complete';
  } else if (meeting && approved) {
    steps.find((s) => s.id === 'analysis')!.status = 'current';
  }

  if (analysis?.reviewStatus === DocumentReviewStatus.APPROVED) {
    steps.find((s) => s.id === 'approve-analysis')!.status = 'complete';
  } else if (analysis) {
    steps.find((s) => s.id === 'approve-analysis')!.status = 'current';
  }

  const hasFollowUp = !!questionnaire?.content?.trim() && !hasFormalQuestionnaire(lead);
  if (hasFollowUp || hasFormalQuestionnaire(lead)) {
    steps.find((s) => s.id === 'follow-up')!.status = 'complete';
  } else if (analysis?.reviewStatus === DocumentReviewStatus.APPROVED) {
    steps.find((s) => s.id === 'follow-up')!.status = 'current';
  }

  if (hasFormalQuestionnaire(lead)) {
    steps.find((s) => s.id === 'questionnaire')!.status = 'complete';
  } else if (hasFollowUp) {
    steps.find((s) => s.id === 'questionnaire')!.status = 'current';
  }

  if (
    questionnaire?.status === QuestionnaireStatus.SENT ||
    lead.status === LeadStatus.QUESTIONNAIRE_SENT
  ) {
    steps.find((s) => s.id === 'send')!.status = 'complete';
  } else if (questionnaire?.status === QuestionnaireStatus.APPROVED) {
    steps.find((s) => s.id === 'send')!.status = 'current';
  }

  if (canPromote(lead)) {
    steps.find((s) => s.id === 'promote')!.status = 'current';
  }

  let nextStep: PlaybookNextStep | null = null;

  if (!intakeDone) {
    nextStep = {
      label: 'Complete intake',
      description: `Missing: ${missingIntake.join(', ')}`,
      actionType: 'complete_intake',
      blockers,
      canAct: true,
    };
  } else if (isLead) {
    nextStep = {
      label: 'Accept lead',
      description: 'Move to Contact stage to start research.',
      actionType: 'accept_lead',
      blockers: [],
      canAct: true,
    };
  } else if (!hasResearch) {
    nextStep = {
      label: 'Generate research',
      description: 'AI dossier from intake, website, and attachments.',
      actionType: 'generate_research',
      blockers: [],
      canAct: true,
    };
  } else if (lead.status === LeadStatus.RESEARCH_PENDING) {
    nextStep = {
      label: 'Review and approve research',
      description: 'Edit the dossier if needed, then approve.',
      actionType: 'approve_research',
      tab: 'research',
      blockers: [],
      canAct: true,
    };
  } else if (!meeting) {
    nextStep = {
      label: 'Add discovery meeting notes',
      description: 'Upload notes or transcript from the discovery call.',
      actionType: 'add_meeting_notes',
      tab: 'discovery',
      blockers: [],
      canAct: true,
    };
  } else if (!analysis) {
    nextStep = {
      label: 'Generate situational analysis',
      description: 'AI analysis from research dossier and meeting notes.',
      actionType: 'generate_analysis',
      tab: 'discovery',
      blockers: [],
      canAct: true,
    };
  } else if (analysis.reviewStatus !== DocumentReviewStatus.APPROVED) {
    nextStep = {
      label: 'Approve situational analysis',
      description: 'Review the AI analysis before generating follow-up.',
      actionType: 'approve_analysis',
      tab: 'discovery',
      blockers: [],
      canAct: true,
    };
  } else if (!hasFollowUp) {
    nextStep = {
      label: 'Generate follow-up questions',
      description: 'AI follow-up questions based on discovery analysis.',
      actionType: 'generate_follow_up',
      tab: 'discovery',
      blockers: [],
      canAct: true,
    };
  } else if (!hasFormalQuestionnaire(lead)) {
    nextStep = {
      label: 'Generate questionnaire',
      description: 'Formal discovery questionnaire for the prospect.',
      actionType: 'generate_questionnaire',
      tab: 'discovery',
      blockers: [],
      canAct: true,
    };
  } else if (
    questionnaire &&
    questionnaire.status === QuestionnaireStatus.DRAFT
  ) {
    nextStep = {
      label: 'Approve questionnaire',
      description: 'Review the questionnaire draft before sending.',
      actionType: 'approve_questionnaire',
      tab: 'discovery',
      blockers: [],
      canAct: true,
    };
  } else if (questionnaire?.status === QuestionnaireStatus.APPROVED) {
    nextStep = {
      label: 'Send questionnaire',
      description: 'Send the approved questionnaire to the prospect.',
      actionType: 'send_questionnaire',
      tab: 'discovery',
      blockers: [],
      canAct: true,
    };
  } else if (canPromote(lead)) {
    nextStep = {
      label: 'Promote to client',
      description: 'Creates client workspace and copies dossier.',
      actionType: 'promote_lead',
      blockers: [],
      canAct: true,
    };
  }

  const done = steps.filter((s) => s.status === 'complete').length;

  return {
    entityType: 'lead',
    entityId: lead.id,
    title: lead.companyName,
    progressLabel: `${done}/${steps.length}`,
    steps,
    nextStep,
    blockers,
  };
}
