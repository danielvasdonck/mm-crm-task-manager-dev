export type PlaybookStepStatus =
  | 'complete'
  | 'current'
  | 'blocked'
  | 'upcoming';

export type PlaybookActionType =
  | 'navigate'
  | 'generate_research'
  | 'approve_research'
  | 'promote_lead'
  | 'accept_lead'
  | 'complete_intake'
  | 'add_meeting_notes'
  | 'generate_analysis'
  | 'generate_follow_up'
  | 'generate_questionnaire'
  | 'approve_analysis'
  | 'approve_questionnaire'
  | 'send_questionnaire'
  | 'generate_scoping'
  | 'generate_proposal'
  | 'generate_work_plan'
  | 'generate_reporting'
  | 'mark_won'
  | 'none'
  | 'generate_admin';

export type PlaybookStep = {
  id: string;
  label: string;
  status: PlaybookStepStatus;
  tab?: string;
  description?: string;
};

export type PlaybookNextStep = {
  label: string;
  description: string;
  actionType: PlaybookActionType;
  tab?: string;
  href?: string;
  blockers: string[];
  canAct: boolean;
};

export type PlaybookResponse = {
  entityType: 'lead' | 'client';
  entityId: string;
  title: string;
  progressLabel: string;
  steps: PlaybookStep[];
  nextStep: PlaybookNextStep | null;
  blockers: string[];
};
