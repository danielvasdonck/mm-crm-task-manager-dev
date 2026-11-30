import { Inject, Injectable, Logger, forwardRef } from '@nestjs/common';
import {
  AiJob,
  AiJobStatus,
  AiJobType,
  AssignedTaskEntityType,
  AssignedTaskStatus,
  AssignedTaskType,
  DocumentReviewStatus,
  UserRole,
} from '@prisma/client';
import { AiJobsService } from '../ai-jobs/ai-jobs.service';
import { AssignedTasksService } from '../assigned-tasks/assigned-tasks.service';
import { PlaybookService } from '../playbook/playbook.service';
import type { PlaybookActionType } from '../playbook/playbook.types';
import { PrismaService } from '../prisma/prisma.service';
import {
  HUMAN_ACTION_TASK,
  HUMAN_PLAYBOOK_ACTIONS,
  JOB_REVIEW_MAP,
  mapPlaybookToJobType,
} from './orchestrator.constants';

@Injectable()
export class WorkflowOrchestratorService {
  private readonly logger = new Logger(WorkflowOrchestratorService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly playbook: PlaybookService,
    private readonly tasks: AssignedTasksService,
    @Inject(forwardRef(() => AiJobsService))
    private readonly aiJobs: AiJobsService,
  ) {}

  async onAiJobCompleted(job: AiJob) {
    if (job.status !== AiJobStatus.COMPLETED) return;

    const config = JOB_REVIEW_MAP[job.type];
    if (config) {
      await this.markReadyForReview(job, config);
      await this.createReviewTaskFromJob(job, config);
    }
  }

  async advanceLead(leadId: string) {
    const lead = await this.prisma.lead.findUnique({ where: { id: leadId } });
    if (!lead?.automationEnabled) return;

    const playbook = await this.playbook.getLeadPlaybook(leadId);
    await this.processPlaybookStep('lead', leadId, playbook.nextStep?.actionType ?? null, {
      canAct: playbook.nextStep?.canAct ?? false,
      blockers: playbook.blockers,
      label: playbook.nextStep?.label,
      leadId,
    });
  }

  async advanceClient(clientId: string) {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
    });
    if (!client?.automationEnabled) return;

    const playbook = await this.playbook.getClientPlaybook(clientId);
    await this.processPlaybookStep(
      'client',
      clientId,
      playbook.nextStep?.actionType ?? null,
      {
        canAct: playbook.nextStep?.canAct ?? false,
        blockers: playbook.blockers,
        label: playbook.nextStep?.label,
        clientId,
      },
    );
  }

  async onLeadAccepted(leadId: string) {
    await this.advanceLead(leadId);
  }

  async onMeetingCompleted(meetingId: string) {
    const meeting = await this.prisma.meeting.findUnique({
      where: { id: meetingId },
    });
    if (!meeting) return;
    await this.advanceLead(meeting.leadId);
  }

  async onArtifactApproved(params: {
    actorId: string;
    leadId?: string;
    clientId?: string;
    documentId?: string;
    researchBriefId?: string;
    analysisId?: string;
    questionnaireId?: string;
  }) {
    if (params.researchBriefId && params.leadId) {
      await this.prisma.researchBrief.update({
        where: { id: params.researchBriefId },
        data: {
          reviewStatus: DocumentReviewStatus.APPROVED,
          approvedById: params.actorId,
          approvedAt: new Date(),
        },
      });
      await this.tasks.completeOpenTasksForArtifact({
        leadId: params.leadId,
        types: [AssignedTaskType.APPROVE_RESEARCH],
        researchBriefId: params.researchBriefId,
      });
      await this.advanceLead(params.leadId);
      return;
    }

    if (params.analysisId && params.leadId) {
      await this.prisma.discoveryAnalysis.update({
        where: { id: params.analysisId },
        data: {
          reviewStatus: DocumentReviewStatus.APPROVED,
          approvedById: params.actorId,
          approvedAt: new Date(),
        },
      });
      await this.tasks.completeOpenTasksForArtifact({
        leadId: params.leadId,
        types: [AssignedTaskType.REVIEW_ANALYSIS],
        linkedMeetingId: await this.meetingIdForAnalysis(params.analysisId),
      });
      await this.advanceLead(params.leadId);
      return;
    }

    if (params.questionnaireId && params.leadId) {
      await this.tasks.completeOpenTasksForArtifact({
        leadId: params.leadId,
        types: [
          AssignedTaskType.SEND_QUESTIONNAIRE,
          AssignedTaskType.REVIEW_FOLLOW_UP,
        ],
        linkedQuestionnaireId: params.questionnaireId,
      });
      await this.advanceLead(params.leadId);
      return;
    }

    if (params.documentId && params.clientId) {
      await this.prisma.clientDocument.update({
        where: { id: params.documentId },
        data: {
          reviewStatus: DocumentReviewStatus.APPROVED,
          approvedById: params.actorId,
          approvedAt: new Date(),
        },
      });
      await this.tasks.completeOpenTasksForArtifact({
        clientId: params.clientId,
        documentId: params.documentId,
      });
      await this.advanceClient(params.clientId);
    }
  }

  async onLeadPromoted(leadId: string, clientId: string) {
    await this.advanceClient(clientId);
  }

  async onClientWon(clientId: string) {
    await this.advanceClient(clientId);
  }

  async onClientMeetingsUpdated(clientId: string) {
    await this.advanceClient(clientId);
  }

  async onQuestionnaireSent(leadId: string, questionnaireId: string) {
    await this.tasks.completeOpenTasksForArtifact({
      leadId,
      types: [AssignedTaskType.SEND_QUESTIONNAIRE],
      linkedQuestionnaireId: questionnaireId,
    });
    await this.advanceLead(leadId);
  }

  async onFollowUpReviewed(leadId: string, questionnaireId?: string) {
    await this.tasks.completeOpenTasksForArtifact({
      leadId,
      types: [AssignedTaskType.REVIEW_FOLLOW_UP],
      linkedQuestionnaireId: questionnaireId,
    });
    await this.advanceLead(leadId);
  }

  private async meetingIdForAnalysis(analysisId: string) {
    const analysis = await this.prisma.discoveryAnalysis.findUnique({
      where: { id: analysisId },
      select: { meetingId: true },
    });
    return analysis?.meetingId;
  }

  private async processPlaybookStep(
    entityType: 'lead' | 'client',
    entityId: string,
    actionType: PlaybookActionType | null,
    ctx: {
      canAct: boolean;
      blockers: string[];
      label?: string;
      leadId?: string;
      clientId?: string;
    },
  ) {
    if (!actionType || actionType === 'none') return;

    if (HUMAN_PLAYBOOK_ACTIONS.has(actionType)) {
      await this.ensureHumanTask(entityType, entityId, actionType, ctx);
      return;
    }

    if (actionType.startsWith('generate_') && ctx.canAct) {
      const jobType = mapPlaybookToJobType(actionType, entityType);
      if (!jobType) return;

      const jobEntityId =
        entityType === 'lead' ? ctx.leadId! : ctx.clientId!;
      if (await this.shouldSkipAutoGenerate(jobEntityId, jobType, entityType)) {
        return;
      }

      if (!(await this.hasPendingJob(jobEntityId, jobType))) {
        this.logger.log(
          `Auto-enqueue ${jobType} for ${entityType} ${jobEntityId}`,
        );
        await this.aiJobs.enqueue(jobType, jobEntityId);
      }
      return;
    }

    if (ctx.blockers.length > 0) {
      await this.ensureBlockedTask(entityType, entityId, ctx.blockers);
    }
  }

  private async shouldSkipAutoGenerate(
    entityId: string,
    jobType: AiJobType,
    entityType: 'lead' | 'client',
  ): Promise<boolean> {
    const config = JOB_REVIEW_MAP[jobType];
    if (!config) return false;

    if (config.usesResearchBrief && entityType === 'lead') {
      const brief = await this.prisma.researchBrief.findUnique({
        where: { leadId: entityId },
      });
      if (
        brief &&
        (brief.reviewStatus === DocumentReviewStatus.READY_FOR_REVIEW ||
          brief.reviewStatus === DocumentReviewStatus.APPROVED)
      ) {
        return true;
      }
    }

    if (config.usesDiscoveryAnalysis && entityType === 'lead') {
      const lead = await this.prisma.lead.findUnique({
        where: { id: entityId },
        include: {
          meetings: { include: { analysis: true }, orderBy: { createdAt: 'desc' } },
        },
      });
      const analysis = lead?.meetings.find((m) => m.analysis)?.analysis;
      if (
        analysis &&
        (analysis.reviewStatus === DocumentReviewStatus.READY_FOR_REVIEW ||
          analysis.reviewStatus === DocumentReviewStatus.APPROVED)
      ) {
        return true;
      }
    }

    if (config.usesQuestionnaire && entityType === 'lead') {
      const lead = await this.prisma.lead.findUnique({
        where: { id: entityId },
        select: { status: true },
      });
      if (jobType === AiJobType.LEAD_QUESTIONNAIRE) {
        const statuses = [
          'QUESTIONNAIRE_GENERATED',
          'QUESTIONNAIRE_SENT',
          'QUALIFIED',
        ] as const;
        if (lead && statuses.includes(lead.status as (typeof statuses)[number])) {
          return true;
        }
      }
      if (jobType === AiJobType.LEAD_FOLLOW_UP) {
        const questionnaire = await this.prisma.questionnaire.findFirst({
          where: { leadId: entityId },
          orderBy: { createdAt: 'desc' },
        });
        const formalDone =
          lead?.status === 'QUESTIONNAIRE_GENERATED' ||
          lead?.status === 'QUESTIONNAIRE_SENT';
        if (questionnaire?.content?.trim() && !formalDone) {
          return true;
        }
      }
    }

    if (config.mergeKey && entityType === 'client') {
      const doc = await this.prisma.clientDocument.findUnique({
        where: {
          clientId_mergeKey: {
            clientId: entityId,
            mergeKey: config.mergeKey,
          },
        },
      });
      if (
        doc?.contentMarkdown?.trim() &&
        (doc.reviewStatus === DocumentReviewStatus.READY_FOR_REVIEW ||
          doc.reviewStatus === DocumentReviewStatus.APPROVED)
      ) {
        return true;
      }
    }

    return false;
  }

  private async hasPendingJob(entityId: string, type: AiJobType) {
    const pending = await this.prisma.aiJob.findFirst({
      where: {
        entityId,
        type,
        status: { in: [AiJobStatus.QUEUED, AiJobStatus.RUNNING] },
      },
    });
    return !!pending;
  }

  private async ensureHumanTask(
    entityType: 'lead' | 'client',
    entityId: string,
    actionType: PlaybookActionType,
    ctx: { label?: string; leadId?: string; clientId?: string },
  ) {
    const mapping = HUMAN_ACTION_TASK[actionType];
    if (!mapping) return;

    const assigneeId =
      entityType === 'lead'
        ? await this.resolveAssigneeForLead(entityId)
        : await this.resolveAssigneeForClient(entityId);

    await this.tasks.createSystemTask({
      assigneeId,
      title: ctx.label ?? mapping.title,
      description: mapping.description,
      type: mapping.taskType,
      entityType:
        entityType === 'lead'
          ? AssignedTaskEntityType.LEAD
          : AssignedTaskEntityType.CLIENT,
      leadId: ctx.leadId,
      clientId: ctx.clientId,
    });
  }

  private async ensureBlockedTask(
    entityType: 'lead' | 'client',
    entityId: string,
    blockers: string[],
  ) {
    const assigneeId =
      entityType === 'lead'
        ? await this.resolveAssigneeForLead(entityId)
        : await this.resolveAssigneeForClient(entityId);

    await this.tasks.createSystemTask({
      assigneeId,
      title: 'Unblock workflow',
      description: blockers.join('; '),
      type: AssignedTaskType.CUSTOM,
      priority: 'HIGH',
      status: AssignedTaskStatus.BLOCKED,
      entityType:
        entityType === 'lead'
          ? AssignedTaskEntityType.LEAD
          : AssignedTaskEntityType.CLIENT,
      leadId: entityType === 'lead' ? entityId : undefined,
      clientId: entityType === 'client' ? entityId : undefined,
    });
  }

  private async markReadyForReview(
    job: AiJob,
    config: (typeof JOB_REVIEW_MAP)[AiJobType],
  ) {
    if (!config) return;

    const result = (job.result ?? {}) as Record<string, unknown>;
    const documentId =
      typeof result.documentId === 'string' ? result.documentId : undefined;

    if (config.usesResearchBrief) {
      const leadId = job.entityId;
      await this.prisma.researchBrief.updateMany({
        where: { leadId },
        data: { reviewStatus: DocumentReviewStatus.READY_FOR_REVIEW },
      });
      return;
    }

    if (config.usesDiscoveryAnalysis) {
      const meetingId =
        typeof result.meetingId === 'string' ? result.meetingId : undefined;
      if (meetingId) {
        await this.prisma.discoveryAnalysis.updateMany({
          where: { meetingId },
          data: { reviewStatus: DocumentReviewStatus.READY_FOR_REVIEW },
        });
      }
      return;
    }

    if (documentId) {
      await this.prisma.clientDocument.updateMany({
        where: { id: documentId },
        data: { reviewStatus: DocumentReviewStatus.READY_FOR_REVIEW },
      });
      return;
    }

    if (config.mergeKey) {
      const clientId = job.entityId;
      await this.prisma.clientDocument.updateMany({
        where: { clientId, mergeKey: config.mergeKey },
        data: { reviewStatus: DocumentReviewStatus.READY_FOR_REVIEW },
      });
    }
  }

  private async createReviewTaskFromJob(
    job: AiJob,
    config: NonNullable<(typeof JOB_REVIEW_MAP)[AiJobType]>,
  ) {
    const entity = await this.resolveEntityFromJob(job);
    if (!entity) return;

    const assigneeId =
      entity.type === 'lead'
        ? await this.resolveAssigneeForLead(entity.id)
        : await this.resolveAssigneeForClient(entity.id);

    const result = (job.result ?? {}) as Record<string, unknown>;
    const documentId =
      typeof result.documentId === 'string' ? result.documentId : undefined;

    let researchBriefId: string | undefined;
    if (config.usesResearchBrief) {
      const brief = await this.prisma.researchBrief.findUnique({
        where: { leadId: job.entityId },
      });
      researchBriefId = brief?.id;
    }

    let linkedMeetingId: string | undefined;
    if (config.usesDiscoveryAnalysis) {
      linkedMeetingId =
        typeof result.meetingId === 'string' ? result.meetingId : undefined;
      if (!linkedMeetingId && job.type === AiJobType.MEETING_ANALYSIS) {
        linkedMeetingId = job.entityId;
      }
    }

    let linkedQuestionnaireId: string | undefined;
    if (config.usesQuestionnaire) {
      linkedQuestionnaireId =
        typeof result.questionnaireId === 'string'
          ? result.questionnaireId
          : typeof result.id === 'string'
            ? result.id
            : undefined;
      if (!linkedQuestionnaireId && entity.type === 'lead') {
        const q = await this.prisma.questionnaire.findFirst({
          where: { leadId: entity.id },
          orderBy: { createdAt: 'desc' },
        });
        linkedQuestionnaireId = q?.id;
      }
    }

    await this.tasks.createSystemTask({
      assigneeId,
      title: config.title,
      description: `AI draft ready — review and approve before continuing.`,
      type: config.taskType,
      entityType:
        entity.type === 'lead'
          ? AssignedTaskEntityType.LEAD
          : AssignedTaskEntityType.CLIENT,
      leadId: entity.type === 'lead' ? entity.id : undefined,
      clientId: entity.type === 'client' ? entity.id : entity.clientId,
      linkedDocumentId: documentId,
      linkedResearchBriefId: researchBriefId,
      linkedMeetingId,
      linkedQuestionnaireId,
    });
  }

  private async resolveEntityFromJob(
    job: AiJob,
  ): Promise<
    | { type: 'lead'; id: string; clientId?: string }
    | { type: 'client'; id: string }
    | null
  > {
    const clientJobTypes = new Set<AiJobType>([
      AiJobType.CLIENT_ANALYSIS,
      AiJobType.CLIENT_FOLLOW_UP,
      AiJobType.CLIENT_SCOPING_BRIEF,
      AiJobType.CLIENT_PROPOSAL,
      AiJobType.CLIENT_WORK_PLAN,
      AiJobType.CLIENT_REPORTING_SUMMARY,
      AiJobType.CLIENT_ADMIN_PACK,
    ]);

    if (clientJobTypes.has(job.type)) {
      return { type: 'client', id: job.entityId };
    }

    if (job.type === AiJobType.MEETING_ANALYSIS) {
      const meeting = await this.prisma.meeting.findUnique({
        where: { id: job.entityId },
        include: { lead: { select: { id: true, clientId: true } } },
      });
      if (!meeting) return null;
      return {
        type: 'lead',
        id: meeting.leadId,
        clientId: meeting.lead.clientId ?? undefined,
      };
    }

    const lead = await this.prisma.lead.findUnique({
      where: { id: job.entityId },
      select: { id: true, clientId: true },
    });
    if (lead) {
      return { type: 'lead', id: lead.id, clientId: lead.clientId ?? undefined };
    }

    return null;
  }

  async resolveAssigneeForLead(leadId: string): Promise<string> {
    const owner = await this.prisma.leadMember.findFirst({
      where: { leadId, role: 'OWNER' },
    });
    if (owner) return owner.userId;

    const member = await this.prisma.leadMember.findFirst({
      where: { leadId },
    });
    if (member) return member.userId;

    return this.findDefaultOpsUserId();
  }

  async resolveAssigneeForClient(clientId: string): Promise<string> {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      select: { accountManagerId: true },
    });
    if (client?.accountManagerId) return client.accountManagerId;

    const lead = await this.prisma.lead.findFirst({
      where: { clientId },
      select: { id: true },
    });
    if (lead) return this.resolveAssigneeForLead(lead.id);

    return this.findDefaultOpsUserId();
  }

  private async findDefaultOpsUserId(): Promise<string> {
    const admin = await this.prisma.user.findFirst({
      where: {
        isActive: true,
        role: { in: [UserRole.SUPER_ADMIN, UserRole.ADMIN] },
      },
      orderBy: { createdAt: 'asc' },
    });
    if (!admin) {
      throw new Error('No active admin user found for task assignment');
    }
    return admin.id;
  }
}
