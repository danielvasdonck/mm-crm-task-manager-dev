import { Injectable, NotFoundException } from '@nestjs/common';
import {
  InsightStatus,
  OpportunityActionType,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { shouldSurface } from './action-catalog';
import { CompanyWatchService } from './company-watch.service';

function startOfYesterdayJst(now = new Date()): Date {
  // ~last 36h covers "yesterday" morning brief window in JST without tz bugs
  return new Date(now.getTime() - 36 * 60 * 60 * 1000);
}

@Injectable()
export class MorningBriefService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly watches: CompanyWatchService,
  ) {}

  async getMorningBrief(_userId: string) {
    const since = startOfYesterdayJst();
    const activeWatches = await this.watches.listActiveWatches();

    const insights = await this.prisma.opportunityInsight.findMany({
      where: {
        status: InsightStatus.NEW,
        createdAt: { gte: since },
        importance: { gte: 3 },
        severity: { in: ['MEDIUM', 'HIGH', 'CRITICAL'] },
      },
      include: {
        event: {
          include: {
            client: { select: { id: true, name: true } },
            lead: { select: { id: true, companyName: true } },
          },
        },
      },
      orderBy: [{ importance: 'desc' }, { createdAt: 'desc' }],
      take: 20,
    });

    const surfaced = insights.filter(shouldSurface);

    const totalEvents = await this.prisma.businessEvent.count({
      where: { detectedAt: { gte: since } },
    });

    return {
      greeting: 'Good morning',
      totalEventsYesterday: totalEvents,
      requiringAttention: surfaced.length,
      activeWatches,
      items: surfaced.map((i) => ({
        insightId: i.id,
        companyName:
          i.event.client?.name ?? i.event.lead?.companyName ?? 'Unknown',
        entity: i.event.client
          ? { kind: 'client' as const, id: i.event.client.id }
          : i.event.lead
            ? { kind: 'lead' as const, id: i.event.lead.id }
            : null,
        eventType: i.event.type,
        category: i.event.category,
        title: i.event.title,
        whyItMatters: i.whyItMatters,
        aiSummary: i.aiSummary,
        suggestedAction: i.suggestedAction,
        actionType: i.actionType,
        importance: i.importance,
        urgency: i.urgency,
        severity: i.severity,
        businessImpact: i.businessImpact,
        judgmentConfidence: i.judgmentConfidence,
        sourceUrl: i.event.sourceUrl,
        createdAt: i.createdAt,
      })),
    };
  }

  async getTimeline(params: { clientId?: string; leadId?: string }) {
    if (!params.clientId && !params.leadId) {
      throw new NotFoundException('clientId or leadId required');
    }

    const watch = params.clientId
      ? await this.watches.findByClient(params.clientId)
      : params.leadId
        ? await this.watches.findByLead(params.leadId)
        : null;

    const events = await this.prisma.businessEvent.findMany({
      where: {
        ...(params.clientId ? { clientId: params.clientId } : {}),
        ...(params.leadId ? { leadId: params.leadId } : {}),
      },
      include: { insight: true },
      orderBy: { detectedAt: 'desc' },
      take: 100,
    });

    const narrative = this.buildNarrative(events);

    return {
      narrative,
      watch: watch ? this.watches.toStatus(watch) : null,
      events: events.map((e) => ({
        id: e.id,
        type: e.type,
        category: e.category,
        title: e.title,
        summary: e.summary,
        sourceUrl: e.sourceUrl,
        detectionConfidence: e.detectionConfidence,
        detectedAt: e.detectedAt,
        insight: e.insight
          ? {
              id: e.insight.id,
              whyItMatters: e.insight.whyItMatters,
              suggestedAction: e.insight.suggestedAction,
              actionType: e.insight.actionType,
              importance: e.insight.importance,
              severity: e.insight.severity,
              urgency: e.insight.urgency,
              status: e.insight.status,
            }
          : null,
      })),
    };
  }

  async acknowledge(insightId: string, userId: string) {
    return this.prisma.opportunityInsight.update({
      where: { id: insightId },
      data: {
        status: InsightStatus.ACKNOWLEDGED,
        acknowledgedAt: new Date(),
        acknowledgedById: userId,
      },
    });
  }

  async dismiss(insightId: string) {
    return this.prisma.opportunityInsight.update({
      where: { id: insightId },
      data: {
        status: InsightStatus.DISMISSED,
        dismissedAt: new Date(),
      },
    });
  }

  async act(insightId: string) {
    const insight = await this.prisma.opportunityInsight.findUnique({
      where: { id: insightId },
      include: { event: true },
    });
    if (!insight) throw new NotFoundException('Insight not found');

    const updated = await this.prisma.opportunityInsight.update({
      where: { id: insightId },
      data: {
        status: InsightStatus.ACTED,
        actedAt: new Date(),
      },
    });

    return {
      insight: updated,
      nextHref: this.hrefForAction(
        insight.actionType,
        insight.event.clientId,
        insight.event.leadId,
      ),
    };
  }

  private hrefForAction(
    action: OpportunityActionType,
    clientId: string | null,
    leadId: string | null,
  ): string | null {
    if (clientId) {
      switch (action) {
        case OpportunityActionType.REVIEW_PROPOSAL:
          return `/clients/${clientId}?tab=proposal`;
        case OpportunityActionType.STRATEGY_NOTE:
        case OpportunityActionType.COMPETITIVE_BRIEF:
        case OpportunityActionType.REVIEW_POSITIONING:
          return `/clients/${clientId}?tab=strategy`;
        default:
          return `/clients/${clientId}`;
      }
    }
    if (leadId) return `/leads/${leadId}`;
    return null;
  }

  private buildNarrative(
    events: { type: string; detectedAt: Date; title: string }[],
  ): string | null {
    if (events.length < 3) return null;

    const sixMonthsAgo = Date.now() - 180 * 24 * 60 * 60 * 1000;
    const recent = events.filter(
      (e) => e.detectedAt.getTime() >= sixMonthsAgo,
    );
    if (recent.length < 3) return null;

    const expansionTypes = new Set([
      'FUNDING',
      'EXPANSION',
      'PRODUCT_LAUNCH',
      'PRICING_CHANGED',
      'EXEC_CHANGE',
    ]);
    const hits = recent.filter((e) => expansionTypes.has(e.type));
    if (hits.length >= 3) {
      return 'This company shows a rapid expansion pattern across recent commercial and organizational signals.';
    }
    return null;
  }
}
