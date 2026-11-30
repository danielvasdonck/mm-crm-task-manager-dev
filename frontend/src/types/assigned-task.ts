export type AssignedTaskStatus =
  | 'TODO'
  | 'IN_PROGRESS'
  | 'BLOCKED'
  | 'DONE'
  | 'CANCELLED';

export type AssignedTaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type AssignedTaskEntityType =
  | 'LEAD'
  | 'CLIENT'
  | 'MEETING'
  | 'DEAL'
  | 'CAMPAIGN'
  | 'PROJECT';

export type AssignedTaskType =
  | 'CUSTOM'
  | 'REVIEW_LEAD_INTAKE'
  | 'RUN_LEAD_RESEARCH'
  | 'APPROVE_RESEARCH'
  | 'SCHEDULE_DISCOVERY_CALL'
  | 'CONDUCT_DISCOVERY_MEETING'
  | 'UPLOAD_MEETING_TRANSCRIPT'
  | 'GENERATE_FOLLOW_UP_QUESTIONS'
  | 'SEND_QUESTIONNAIRE'
  | 'PROMOTE_LEAD_TO_CLIENT'
  | 'DRAFT_SCOPING_BRIEF'
  | 'DRAFT_PROPOSAL'
  | 'REVIEW_PROPOSAL'
  | 'REVIEW_ANALYSIS'
  | 'REVIEW_SCOPING_BRIEF'
  | 'REVIEW_FOLLOW_UP'
  | 'REVIEW_WORK_PLAN'
  | 'CLIENT_KICKOFF_MEETING'
  | 'UPLOAD_MEETING_NOTES'
  | 'RUN_SITUATIONAL_ANALYSIS'
  | 'BUILD_WORK_PLAN'
  | 'CAMPAIGN_SETUP'
  | 'CREATIVE_REVIEW'
  | 'WEEKLY_REPORT'
  | 'MONTHLY_QBR_PREP'
  | 'ADMIN_PACK_PREP'
  | 'UPDATE_DEAL'
  | 'SEND_CONTRACT_FOLLOW_UP'
  | 'REVIEW_INTELLIGENCE_INSIGHT';

export type TaskUser = {
  id: string;
  name: string;
  email: string;
  role?: string;
};

export type AssignedTask = {
  id: string;
  title: string;
  description: string | null;
  type: AssignedTaskType;
  status: AssignedTaskStatus;
  priority: AssignedTaskPriority;
  dueDate: string | null;
  assigneeId: string;
  createdById: string;
  entityType: AssignedTaskEntityType;
  leadId: string | null;
  clientId: string | null;
  meetingId: string | null;
  dealId: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  assignee: TaskUser;
  createdBy: TaskUser;
  lead?: { id: string; companyName: string } | null;
  client?: { id: string; name: string } | null;
  meeting?: { id: string; title: string; leadId: string } | null;
  deal?: { id: string; title: string } | null;
};

export type CreateAssignedTaskInput = {
  title: string;
  description?: string;
  type?: AssignedTaskType;
  priority?: AssignedTaskPriority;
  dueDate?: string;
  assigneeId: string;
  entityType: AssignedTaskEntityType;
  leadId?: string;
  clientId?: string;
  meetingId?: string;
  dealId?: string;
};

export const TASK_STATUS_LABELS: Record<AssignedTaskStatus, string> = {
  TODO: 'To do',
  IN_PROGRESS: 'In progress',
  BLOCKED: 'Blocked',
  DONE: 'Done',
  CANCELLED: 'Cancelled',
};

export const TASK_PRIORITY_LABELS: Record<AssignedTaskPriority, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  URGENT: 'Urgent',
};

export const TASK_TYPE_LABELS: Partial<Record<AssignedTaskType, string>> = {
  CUSTOM: 'Custom',
  REVIEW_LEAD_INTAKE: 'Review lead intake',
  RUN_LEAD_RESEARCH: 'Run lead research',
  APPROVE_RESEARCH: 'Approve research',
  SCHEDULE_DISCOVERY_CALL: 'Schedule discovery call',
  CONDUCT_DISCOVERY_MEETING: 'Conduct discovery meeting',
  UPLOAD_MEETING_TRANSCRIPT: 'Upload meeting transcript',
  GENERATE_FOLLOW_UP_QUESTIONS: 'Generate follow-up questions',
  SEND_QUESTIONNAIRE: 'Send questionnaire',
  PROMOTE_LEAD_TO_CLIENT: 'Promote lead to client',
  DRAFT_SCOPING_BRIEF: 'Draft scoping brief',
  DRAFT_PROPOSAL: 'Draft proposal',
  REVIEW_PROPOSAL: 'Review proposal',
  REVIEW_ANALYSIS: 'Review situational analysis',
  REVIEW_SCOPING_BRIEF: 'Review scoping brief',
  REVIEW_FOLLOW_UP: 'Review follow-up questions',
  REVIEW_WORK_PLAN: 'Review work plan',
  CLIENT_KICKOFF_MEETING: 'Client kickoff meeting',
  UPLOAD_MEETING_NOTES: 'Upload meeting notes',
  RUN_SITUATIONAL_ANALYSIS: 'Run situational analysis',
  BUILD_WORK_PLAN: 'Build work plan',
  CAMPAIGN_SETUP: 'Campaign setup',
  CREATIVE_REVIEW: 'Creative review',
  WEEKLY_REPORT: 'Weekly report',
  MONTHLY_QBR_PREP: 'Monthly QBR prep',
  ADMIN_PACK_PREP: 'Admin pack prep',
  UPDATE_DEAL: 'Update deal',
  SEND_CONTRACT_FOLLOW_UP: 'Send contract follow-up',
  REVIEW_INTELLIGENCE_INSIGHT: 'Review opportunity insight',
};

export const LEAD_TASK_TEMPLATES: AssignedTaskType[] = [
  'REVIEW_LEAD_INTAKE',
  'RUN_LEAD_RESEARCH',
  'APPROVE_RESEARCH',
  'SCHEDULE_DISCOVERY_CALL',
  'CONDUCT_DISCOVERY_MEETING',
  'UPLOAD_MEETING_TRANSCRIPT',
  'GENERATE_FOLLOW_UP_QUESTIONS',
  'SEND_QUESTIONNAIRE',
  'PROMOTE_LEAD_TO_CLIENT',
];

export const CLIENT_TASK_TEMPLATES: AssignedTaskType[] = [
  'DRAFT_SCOPING_BRIEF',
  'DRAFT_PROPOSAL',
  'REVIEW_PROPOSAL',
  'REVIEW_ANALYSIS',
  'REVIEW_SCOPING_BRIEF',
  'REVIEW_FOLLOW_UP',
  'REVIEW_WORK_PLAN',
  'CLIENT_KICKOFF_MEETING',
  'UPLOAD_MEETING_NOTES',
  'RUN_SITUATIONAL_ANALYSIS',
  'BUILD_WORK_PLAN',
  'CAMPAIGN_SETUP',
  'CREATIVE_REVIEW',
  'WEEKLY_REPORT',
  'MONTHLY_QBR_PREP',
  'ADMIN_PACK_PREP',
];
