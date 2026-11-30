import { Injectable, NotFoundException } from '@nestjs/common';
import {
  AssignedTaskStatus,
  AssignedTaskType,
  DocumentReviewStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const REVIEW_TASK_TYPES: AssignedTaskType[] = [
  AssignedTaskType.APPROVE_RESEARCH,
  AssignedTaskType.REVIEW_ANALYSIS,
  AssignedTaskType.REVIEW_SCOPING_BRIEF,
  AssignedTaskType.REVIEW_FOLLOW_UP,
  AssignedTaskType.REVIEW_PROPOSAL,
  AssignedTaskType.REVIEW_WORK_PLAN,
  AssignedTaskType.WEEKLY_REPORT,
  AssignedTaskType.ADMIN_PACK_PREP,
  AssignedTaskType.SEND_QUESTIONNAIRE,
  AssignedTaskType.SCHEDULE_DISCOVERY_CALL,
  AssignedTaskType.CONDUCT_DISCOVERY_MEETING,
  AssignedTaskType.UPLOAD_MEETING_NOTES,
  AssignedTaskType.PROMOTE_LEAD_TO_CLIENT,
  AssignedTaskType.CLIENT_KICKOFF_MEETING,
  AssignedTaskType.REVIEW_INTELLIGENCE_INSIGHT,
];

type ReviewArtifact = {
  kind: 'document' | 'research' | 'analysis' | 'questionnaire';
  id: string;
  title: string;
  content: string | null;
  reviewStatus: string;
  tab?: string;
};

@Injectable()
export class ReviewQueueService {
  constructor(private readonly prisma: PrismaService) {}

  async getReviewQueue(userId: string) {
    const tasks = await this.prisma.assignedTask.findMany({
      where: {
        assigneeId: userId,
        status: { in: [AssignedTaskStatus.TODO, AssignedTaskStatus.IN_PROGRESS] },
        type: { in: REVIEW_TASK_TYPES },
      },
      include: {
        lead: { select: { id: true, companyName: true } },
        client: { select: { id: true, name: true } },
      },
      orderBy: [{ priority: 'desc' }, { dueDate: 'asc' }, { createdAt: 'asc' }],
    });

    const items = await Promise.all(
      tasks.map(async (task) => {
        const artifact = await this.loadArtifact(task);

        return {
          task: {
            id: task.id,
            title: task.title,
            description: task.description,
            type: task.type,
            status: task.status,
            priority: task.priority,
            dueDate: task.dueDate,
            createdAt: task.createdAt,
          },
          entity: task.lead
            ? { kind: 'lead' as const, id: task.lead.id, name: task.lead.companyName }
            : task.client
              ? { kind: 'client' as const, id: task.client.id, name: task.client.name }
              : null,
          artifact,
        };
      }),
    );

    return items.filter((item) => item.entity);
  }

  private async loadArtifact(task: {
    type: AssignedTaskType;
    leadId: string | null;
    clientId: string | null;
    linkedDocumentId: string | null;
    linkedResearchBriefId: string | null;
    linkedMeetingId: string | null;
    linkedQuestionnaireId: string | null;
  }): Promise<ReviewArtifact | null> {
    if (task.linkedDocumentId) {
      const doc = await this.prisma.clientDocument.findUnique({
        where: { id: task.linkedDocumentId },
      });
      if (doc) {
        return {
          kind: 'document',
          id: doc.id,
          title: doc.title,
          content: doc.contentMarkdown,
          reviewStatus: doc.reviewStatus,
          tab: this.tabForMergeKey(doc.mergeKey),
        };
      }
    }

    if (task.linkedResearchBriefId) {
      const brief = await this.prisma.researchBrief.findUnique({
        where: { id: task.linkedResearchBriefId },
      });
      if (brief) {
        return {
          kind: 'research',
          id: brief.id,
          title: 'Research dossier',
          content: brief.rawMarkdown ?? brief.companySummary,
          reviewStatus: brief.reviewStatus,
          tab: 'research',
        };
      }
    }

    if (task.linkedMeetingId) {
      const meeting = await this.prisma.meeting.findUnique({
        where: { id: task.linkedMeetingId },
        include: { analysis: true },
      });
      if (meeting?.analysis) {
        return {
          kind: 'analysis',
          id: meeting.analysis.id,
          title: `Analysis — ${meeting.title}`,
          content:
            meeting.analysis.rawAnalysis ?? meeting.analysis.summary ?? null,
          reviewStatus: meeting.analysis.reviewStatus,
          tab: 'discovery',
        };
      }
    }

    if (task.linkedQuestionnaireId) {
      const q = await this.prisma.questionnaire.findUnique({
        where: { id: task.linkedQuestionnaireId },
      });
      if (q) {
        return {
          kind: 'questionnaire',
          id: q.id,
          title: q.title,
          content: q.content,
          reviewStatus: q.status,
          tab: 'discovery',
        };
      }
    }

    if (task.leadId && task.type === AssignedTaskType.APPROVE_RESEARCH) {
      const brief = await this.prisma.researchBrief.findUnique({
        where: { leadId: task.leadId },
      });
      if (brief) {
        return {
          kind: 'research',
          id: brief.id,
          title: 'Research dossier',
          content: brief.rawMarkdown ?? brief.companySummary,
          reviewStatus: brief.reviewStatus,
          tab: 'research',
        };
      }
    }

    if (task.leadId && task.type === AssignedTaskType.REVIEW_ANALYSIS) {
      const meeting = await this.prisma.meeting.findFirst({
        where: { leadId: task.leadId, analysis: { isNot: null } },
        include: { analysis: true },
        orderBy: { createdAt: 'desc' },
      });
      if (meeting?.analysis) {
        return {
          kind: 'analysis',
          id: meeting.analysis.id,
          title: `Analysis — ${meeting.title}`,
          content:
            meeting.analysis.rawAnalysis ?? meeting.analysis.summary ?? null,
          reviewStatus: meeting.analysis.reviewStatus,
          tab: 'discovery',
        };
      }
    }

    if (
      task.leadId &&
      (task.type === AssignedTaskType.REVIEW_FOLLOW_UP ||
        task.type === AssignedTaskType.SEND_QUESTIONNAIRE)
    ) {
      const q = await this.prisma.questionnaire.findFirst({
        where: { leadId: task.leadId },
        orderBy: { createdAt: 'desc' },
      });
      if (q) {
        return {
          kind: 'questionnaire',
          id: q.id,
          title: q.title,
          content: q.content,
          reviewStatus: q.status,
          tab: 'discovery',
        };
      }
    }

    if (task.clientId && task.type === AssignedTaskType.REVIEW_ANALYSIS) {
      const doc = await this.prisma.clientDocument.findUnique({
        where: {
          clientId_mergeKey: {
            clientId: task.clientId,
            mergeKey: 'discovery-analysis',
          },
        },
      });
      if (doc) {
        return {
          kind: 'document',
          id: doc.id,
          title: doc.title,
          content: doc.contentMarkdown,
          reviewStatus: doc.reviewStatus,
          tab: 'analysis',
        };
      }
    }

    return null;
  }

  async getDocument(documentId: string) {
    const doc = await this.prisma.clientDocument.findUnique({
      where: { id: documentId },
    });
    if (!doc) throw new NotFoundException('Document not found');
    return doc;
  }

  async getAnalysis(analysisId: string) {
    const analysis = await this.prisma.discoveryAnalysis.findUnique({
      where: { id: analysisId },
      include: { meeting: { select: { leadId: true } } },
    });
    if (!analysis) throw new NotFoundException('Analysis not found');
    return analysis;
  }

  private tabForMergeKey(mergeKey: string | null): string | undefined {
    switch (mergeKey) {
      case 'discovery-analysis':
        return 'analysis';
      case 'follow-up-questions':
      case 'scoping-brief':
        return 'strategy';
      case 'proposal-draft':
        return 'proposal';
      case 'work-plan':
        return 'work';
      case 'reporting-summary':
        return 'reporting';
      case 'admin-pack':
        return 'admin';
      default:
        return undefined;
    }
  }
}
