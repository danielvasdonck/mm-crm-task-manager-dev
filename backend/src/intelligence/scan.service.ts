import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  AssignedTaskEntityType,
  AssignedTaskPriority,
  AssignedTaskType,
  InsightSeverity,
  InsightUrgency,
  BusinessImpact,
  LeadActivityType,
  Prisma,
  UserRole,
} from '@prisma/client';
import { AssignedTasksService } from '../assigned-tasks/assigned-tasks.service';
import { PrismaService } from '../prisma/prisma.service';
import { TimelineService } from '../timeline/timeline.service';
import { shouldSurface } from './action-catalog';
import { CompanyWatchService } from './company-watch.service';
import { NewsDetector } from './detectors/news.detector';
import { WebsiteDetector } from './detectors/website.detector';
import { InsightEngineService } from './insight-engine.service';
import { KnowledgeIndexService } from 'src/knowledge/knowledge-index.service';

@Injectable()
export class ScanService {
  private readonly logger = new Logger(ScanService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly watches: CompanyWatchService,
    private readonly websiteDetector: WebsiteDetector,
    private readonly newsDetector: NewsDetector,
    private readonly insightEngine: InsightEngineService,
    private readonly timeline: TimelineService,
    private readonly tasks: AssignedTasksService,
    private readonly knowledgeIndex: KnowledgeIndexService,
  ) {}

  async scanWatch(watchId: string) {
    const watch = await this.prisma.companyWatch.findUnique({
      where: { id: watchId },
      include: {
        lead: true,
        client: {
          include: {
            documents: {
              where: { mergeKey: 'proposal-draft' },
              select: { id: true, contentMarkdown: true },
            },
          },
        },
      },
    });
    if (!watch) throw new NotFoundException(`Watch "${watchId}" not found`);

    const companyName =
      watch.client?.name ?? watch.lead?.companyName ?? 'Unknown company';
    const website = watch.client?.website ?? watch.lead?.website ?? null;

    const watchUrls = Array.isArray(watch.watchUrls)
      ? (watch.watchUrls as string[])
      : undefined;

    const hadBaseline = Boolean(watch.lastSnapshotHash);

    const web = await this.websiteDetector.detect({
      website,
      previousHash: watch.lastSnapshotHash,
      watchUrls,
    });

    let newsCandidates: Awaited<ReturnType<NewsDetector['detect']>> = [];
    try {
      newsCandidates = await this.newsDetector.detect(companyName, website);
    } catch (err) {
      this.logger.warn(`News detect failed for ${companyName}: ${err}`);
    }

    const candidates = [...web.candidates, ...newsCandidates];
    const context = {
      engagementStage: watch.client?.engagementStage,
      hasOpenProposal: Boolean(
        watch.client?.documents?.some((d) => d.contentMarkdown?.trim()),
      ),
    };

    const createdInsights: { id: string; title: string }[] = [];

    for (const candidate of candidates) {
      try {
        const event = await this.prisma.businessEvent.create({
          data: {
            watchId: watch.id,
            leadId: watch.leadId,
            clientId: watch.clientId,
            category: candidate.category,
            type: candidate.type,
            title: candidate.title,
            summary: candidate.summary,
            sourceUrl: candidate.sourceUrl,
            evidence: candidate.evidence as Prisma.InputJsonValue | undefined,
            detectionConfidence: candidate.detectionConfidence,
            dedupeKey: candidate.dedupeKey,
          },
        });

        const draft = await this.insightEngine.buildInsight(
          companyName,
          candidate,
          context,
        );

        const insight = await this.prisma.opportunityInsight.create({
          data: {
            eventId: event.id,
            whyItMatters: draft.whyItMatters,
            aiSummary: draft.aiSummary,
            suggestedAction: draft.suggestedAction,
            actionType: draft.actionType,
            importance: draft.importance,
            severity: draft.severity as InsightSeverity,
            urgency: draft.urgency as InsightUrgency,
            businessImpact: draft.businessImpact as BusinessImpact,
            judgmentConfidence: draft.judgmentConfidence,
          },
        });

        if (watch.leadId) {
          await this.timeline.record(
            watch.leadId,
            LeadActivityType.INTELLIGENCE_EVENT,
            event.title,
            draft.whyItMatters,
            {
              eventId: event.id,
              insightId: insight.id,
              type: event.type,
              clientId: watch.clientId ?? undefined,
            },
          );
        } else if (watch.clientId) {
          await this.timeline.recordForClient(
            watch.clientId,
            LeadActivityType.INTELLIGENCE_EVENT,
            event.title,
            draft.whyItMatters,
            {
              clientId: watch.clientId,
              action: 'intelligence_event',
            },
          );
        }

        if (shouldSurface(insight)) {
          const assigneeId = await this.resolveAssignee(watch);
          await this.tasks.createSystemTask({
            assigneeId,
            title: `${companyName}: ${event.title}`,
            description: `${insight.whyItMatters}\n\n→ ${insight.suggestedAction}\n\ninsight:${insight.id}`,
            type: AssignedTaskType.REVIEW_INTELLIGENCE_INSIGHT,
            priority:
              insight.urgency === 'TODAY'
                ? AssignedTaskPriority.HIGH
                : AssignedTaskPriority.MEDIUM,
            entityType: watch.clientId
              ? AssignedTaskEntityType.CLIENT
              : AssignedTaskEntityType.LEAD,
            leadId: watch.leadId ?? undefined,
            clientId: watch.clientId ?? undefined,
          });
          createdInsights.push({ id: insight.id, title: event.title });
        }
      } catch (err) {
        if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === 'P2002'
        ) {
          continue;
        }
        this.logger.warn(`Failed to persist candidate: ${err}`);
      }
    }

    await this.prisma.companyWatch.update({
      where: { id: watch.id },
      data: {
        lastSnapshotHash: web.newHash ?? watch.lastSnapshotHash,
      },
    });

    await this.watches.markScanned(watch.id);

    if (candidates.length > 0 && watch.clientId) {
      this.knowledgeIndex.scheduleClientReindex(watch.clientId);
    }

    const baselined =
      !hadBaseline && Boolean(web.newHash) && candidates.length === 0;

    return {
      watchId: watch.id,
      companyName,
      eventsFound: candidates.length,
      surfaced: createdInsights.length,
      insights: createdInsights,
      baselined,
      websiteMissing: !website?.trim(),
    };
  }

  async scanClient(clientId: string) {
    const watch = await this.watches.ensureWatchForClient(clientId);
    return this.scanWatch(watch.id);
  }

  async scanLead(leadId: string) {
    const watch = await this.watches.ensureWatchForLead(leadId);
    return this.scanWatch(watch.id);
  }

  private async resolveAssignee(watch: {
    leadId: string | null;
    clientId: string | null;
  }): Promise<string> {
    if (watch.clientId) {
      const client = await this.prisma.client.findUnique({
        where: { id: watch.clientId },
        select: { accountManagerId: true },
      });
      if (client?.accountManagerId) return client.accountManagerId;
    }

    if (watch.leadId) {
      const owner = await this.prisma.leadMember.findFirst({
        where: { leadId: watch.leadId, role: 'OWNER' },
      });
      if (owner) return owner.userId;
      const member = await this.prisma.leadMember.findFirst({
        where: { leadId: watch.leadId },
      });
      if (member) return member.userId;
    }

    const admin = await this.prisma.user.findFirst({
      where: {
        isActive: true,
        role: { in: [UserRole.SUPER_ADMIN, UserRole.ADMIN] },
      },
      orderBy: { createdAt: 'asc' },
    });
    if (!admin) throw new Error('No active admin for intelligence task');
    return admin.id;
  }
}
