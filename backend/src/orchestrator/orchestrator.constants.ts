import { AiJobType, AssignedTaskType } from '@prisma/client';
import type { PlaybookActionType } from '../playbook/playbook.types';

export const HUMAN_PLAYBOOK_ACTIONS = new Set<PlaybookActionType>([
  'navigate',
  'approve_research',
  'approve_analysis',
  'approve_questionnaire',
  'send_questionnaire',
  'promote_lead',
  'accept_lead',
  'complete_intake',
  'add_meeting_notes',
  'mark_won',
  'none',
]);

export const HUMAN_ACTION_TASK: Partial<
  Record<
    PlaybookActionType,
    { taskType: AssignedTaskType; title: string; description?: string }
  >
> = {
  approve_research: {
    taskType: AssignedTaskType.APPROVE_RESEARCH,
    title: 'Approve research dossier',
    description: 'Review AI research and approve before discovery.',
  },
  approve_analysis: {
    taskType: AssignedTaskType.REVIEW_ANALYSIS,
    title: 'Approve situational analysis',
    description: 'Review AI analysis and approve before follow-up.',
  },
  approve_questionnaire: {
    taskType: AssignedTaskType.SEND_QUESTIONNAIRE,
    title: 'Approve questionnaire',
    description: 'Review questionnaire draft before sending to prospect.',
  },
  send_questionnaire: {
    taskType: AssignedTaskType.SEND_QUESTIONNAIRE,
    title: 'Send questionnaire',
    description: 'Send the approved questionnaire to the prospect.',
  },
  add_meeting_notes: {
    taskType: AssignedTaskType.UPLOAD_MEETING_NOTES,
    title: 'Upload meeting notes',
    description: 'Add discovery call notes or transcript after the meeting.',
  },
  accept_lead: {
    taskType: AssignedTaskType.REVIEW_LEAD_INTAKE,
    title: 'Accept lead',
    description: 'Review intake and accept the lead into the pipeline.',
  },
  complete_intake: {
    taskType: AssignedTaskType.REVIEW_LEAD_INTAKE,
    title: 'Complete lead intake',
    description: 'Fill in missing intake fields before proceeding.',
  },
  promote_lead: {
    taskType: AssignedTaskType.PROMOTE_LEAD_TO_CLIENT,
    title: 'Promote lead to client',
    description: 'Lead is qualified — promote to client workspace.',
  },
  mark_won: {
    taskType: AssignedTaskType.CLIENT_KICKOFF_MEETING,
    title: 'Mark engagement won',
    description: 'Proposal accepted — mark client as Won and schedule kickoff.',
  },
};

export type JobReviewConfig = {
  taskType: AssignedTaskType;
  title: string;
  tab?: string;
  mergeKey?: string;
  usesResearchBrief?: boolean;
  usesDiscoveryAnalysis?: boolean;
  usesQuestionnaire?: boolean;
};

export const JOB_REVIEW_MAP: Partial<Record<AiJobType, JobReviewConfig>> = {
  [AiJobType.LEAD_RESEARCH]: {
    taskType: AssignedTaskType.APPROVE_RESEARCH,
    title: 'Review research dossier',
    usesResearchBrief: true,
  },
  [AiJobType.MEETING_ANALYSIS]: {
    taskType: AssignedTaskType.REVIEW_ANALYSIS,
    title: 'Review situational analysis',
    tab: 'discovery',
    usesDiscoveryAnalysis: true,
  },
  [AiJobType.LEAD_ANALYSIS]: {
    taskType: AssignedTaskType.REVIEW_ANALYSIS,
    title: 'Review situational analysis',
    tab: 'discovery',
    usesDiscoveryAnalysis: true,
  },
  [AiJobType.LEAD_FOLLOW_UP]: {
    taskType: AssignedTaskType.REVIEW_FOLLOW_UP,
    title: 'Review follow-up questions',
    tab: 'discovery',
    usesQuestionnaire: true,
  },
  [AiJobType.LEAD_QUESTIONNAIRE]: {
    taskType: AssignedTaskType.SEND_QUESTIONNAIRE,
    title: 'Review questionnaire draft',
    tab: 'discovery',
    usesQuestionnaire: true,
  },
  [AiJobType.CLIENT_ANALYSIS]: {
    taskType: AssignedTaskType.REVIEW_ANALYSIS,
    title: 'Review situational analysis',
    tab: 'analysis',
    mergeKey: 'discovery-analysis',
  },
  [AiJobType.CLIENT_FOLLOW_UP]: {
    taskType: AssignedTaskType.REVIEW_FOLLOW_UP,
    title: 'Review follow-up questions',
    tab: 'strategy',
    mergeKey: 'follow-up-questions',
  },
  [AiJobType.CLIENT_SCOPING_BRIEF]: {
    taskType: AssignedTaskType.REVIEW_SCOPING_BRIEF,
    title: 'Review scoping brief',
    tab: 'strategy',
    mergeKey: 'scoping-brief',
  },
  [AiJobType.CLIENT_PROPOSAL]: {
    taskType: AssignedTaskType.REVIEW_PROPOSAL,
    title: 'Review proposal draft',
    tab: 'proposal',
    mergeKey: 'proposal-draft',
  },
  [AiJobType.CLIENT_WORK_PLAN]: {
    taskType: AssignedTaskType.REVIEW_WORK_PLAN,
    title: 'Review work plan',
    tab: 'work',
    mergeKey: 'work-plan',
  },
  [AiJobType.CLIENT_REPORTING_SUMMARY]: {
    taskType: AssignedTaskType.WEEKLY_REPORT,
    title: 'Review weekly report',
    tab: 'reporting',
    mergeKey: 'reporting-summary',
  },
  [AiJobType.CLIENT_ADMIN_PACK]: {
    taskType: AssignedTaskType.ADMIN_PACK_PREP,
    title: 'Review admin pack',
    tab: 'admin',
    mergeKey: 'admin-pack',
  },
};

export function mapPlaybookToJobType(
  action: PlaybookActionType,
  entityType: 'lead' | 'client',
): AiJobType | null {
  switch (action) {
    case 'generate_research':
      return AiJobType.LEAD_RESEARCH;
    case 'generate_analysis':
      return entityType === 'lead'
        ? AiJobType.LEAD_ANALYSIS
        : AiJobType.CLIENT_ANALYSIS;
    case 'generate_follow_up':
      return entityType === 'lead'
        ? AiJobType.LEAD_FOLLOW_UP
        : AiJobType.CLIENT_FOLLOW_UP;
    case 'generate_questionnaire':
      return entityType === 'lead' ? AiJobType.LEAD_QUESTIONNAIRE : null;
    case 'generate_scoping':
      return AiJobType.CLIENT_SCOPING_BRIEF;
    case 'generate_proposal':
      return AiJobType.CLIENT_PROPOSAL;
    case 'generate_work_plan':
      return AiJobType.CLIENT_WORK_PLAN;
    case 'generate_reporting':
      return AiJobType.CLIENT_REPORTING_SUMMARY;
    case 'generate_admin':
      return AiJobType.CLIENT_ADMIN_PACK;
    default:
      return null;
  }
}
