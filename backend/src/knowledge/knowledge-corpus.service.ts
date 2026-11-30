import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { CorpusChunk } from './types';

@Injectable()
export class KnowledgeCorpusService {
  constructor(private readonly prisma: PrismaService) {}

  async gatherForClient(clientId: string): Promise<CorpusChunk[]> {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      include: {
        documents: true,
        attachments: true,
        contacts: true,
        deals: true,
        businessEvents: { include: { insight: true } },
        sourceLead: {
          include: {
            researchBrief: true,
            attachments: true,
            meetings: { include: { analysis: true } },
            questionnaires: true,
            activities: { orderBy: { createdAt: 'desc' } },
            businessEvents: { include: { insight: true } },
          },
        },
      },
    });
    if (!client) throw new NotFoundException(`Client "${clientId}" not found`);

    const chunks: CorpusChunk[] = [];
    const lead = client.sourceLead;
    const leadId = lead?.id ?? null;

    for (const doc of client.documents) {
      if (!doc.contentMarkdown?.trim()) continue;
      chunks.push({
        clientId,
        leadId,
        sourceType: 'DOCUMENT',
        sourceId: doc.id,
        title: doc.title,
        slot: doc.slot,
        text: doc.contentMarkdown,
        updatedAt: doc.updatedAt.toISOString(),
      });
    }

    for (const att of client.attachments) {
      if (!att.extractedText?.trim() || !att.includeInAi) continue;
      chunks.push({
        clientId,
        leadId,
        sourceType: 'ATTACHMENT',
        sourceId: att.id,
        title: att.filename,
        slot: att.slot,
        text: att.extractedText,
        updatedAt: att.createdAt.toISOString(),
      });
    }

    chunks.push({
      clientId,
      leadId,
      sourceType: 'CLIENT_PROFILE',
      sourceId: client.id,
      title: `${client.name} — profile`,
      text: [
        `Company: ${client.name}`,
        `Website: ${client.website ?? ''}`,
        `Industry: ${client.industry ?? ''}`,
        `Stage: ${client.engagementStage}`,
        ...client.contacts.map(
          (c) =>
            `Contact: ${c.firstName} ${c.lastName}` +
            (c.title ? ` (${c.title})` : '') +
            (c.email ? ` <${c.email}>` : '') +
            (c.isPrimary ? ' [primary]' : ''),
        ),
      ].join('\n'),
      updatedAt: client.updatedAt.toISOString(),
    });

    for (const deal of client.deals) {
      chunks.push({
        clientId,
        leadId,
        sourceType: 'DEAL',
        sourceId: deal.id,
        title: deal.title,
        text: [
          `Deal: ${deal.title}`,
          `Stage: ${deal.stage}`,
          `Value: ${deal.value}`,
          deal.probability != null ? `Probability: ${deal.probability}%` : '',
          deal.expectedCloseDate
            ? `Expected close: ${deal.expectedCloseDate.toISOString()}`
            : '',
          deal.closedAt ? `Closed: ${deal.closedAt.toISOString()}` : '',
        ]
          .filter(Boolean)
          .join('\n'),
        updatedAt: deal.updatedAt.toISOString(),
      });
    }

    for (const ev of client.businessEvents) {
      this.pushIntelligence(chunks, clientId, leadId, ev);
    }

    if (lead) {
      if (lead.researchBrief) {
        const rb = lead.researchBrief;
        const text = [
          rb.rawMarkdown,
          rb.companySummary,
          rb.services,
          rb.competitors,
          rb.opportunities,
          rb.risks,
          rb.riskSummary,
          rb.recommendedQuestions,
        ]
          .filter(Boolean)
          .join('\n\n');
        if (text.trim()) {
          chunks.push({
            clientId,
            leadId: lead.id,
            sourceType: 'RESEARCH_BRIEF',
            sourceId: rb.id,
            title: 'Research dossier',
            text,
            updatedAt: rb.createdAt.toISOString(),
          });
        }
      }

      for (const m of lead.meetings) {
        if (m.transcript?.trim()) {
          chunks.push({
            clientId,
            leadId: lead.id,
            sourceType: 'MEETING',
            sourceId: m.id,
            title: m.title,
            text: m.transcript,
            updatedAt: (m.completedAt ?? m.createdAt).toISOString(),
          });
        }

        const a = m.analysis;
        if (a) {
          const text = [
            a.rawAnalysis,
            a.summary,
            a.businessGoals,
            a.painPoints,
            a.currentMarketing,
            a.decisionMakers,
            a.budgetSignals,
            a.missingInformation,
          ]
            .filter(Boolean)
            .join('\n\n');
          if (text.trim()) {
            chunks.push({
              clientId,
              leadId: lead.id,
              sourceType: 'MEETING_ANALYSIS',
              sourceId: a.id,
              title: `Analysis — ${m.title}`,
              text,
              updatedAt: a.createdAt.toISOString(),
            });
          }
        }
      }

      for (const att of lead.attachments) {
        if (!att.extractedText?.trim() || !att.includeInAi) continue;
        chunks.push({
          clientId,
          leadId: lead.id,
          sourceType: 'LEAD_ATTACHMENT',
          sourceId: att.id,
          title: att.filename,
          slot: att.slot,
          text: att.extractedText,
          updatedAt: att.createdAt.toISOString(),
        });
      }

      for (const q of lead.questionnaires) {
        const body = [q.title, q.content, q.answers]
          .filter(Boolean)
          .join('\n\n');
        if (!body.trim()) continue;
        chunks.push({
          clientId,
          leadId: lead.id,
          sourceType: 'QUESTIONNAIRE',
          sourceId: q.id,
          title: q.title,
          text: body,
          updatedAt: q.createdAt.toISOString(),
        });
      }

      for (const a of lead.activities) {
        const text = [a.title, a.description].filter(Boolean).join('\n');
        if (!text.trim()) continue;
        chunks.push({
          clientId,
          leadId: lead.id,
          sourceType: 'ACTIVITY',
          sourceId: a.id,
          title: a.title,
          text,
          updatedAt: a.createdAt.toISOString(),
        });
      }

      for (const ev of lead.businessEvents) {
        if (ev.clientId === clientId) continue; // already indexed via client.businessEvents
        this.pushIntelligence(chunks, clientId, lead.id, ev);
      }
    }

    return chunks;
  }

  /** Latest meaningful corpus change for stale detection. */
  async latestCorpusUpdate(clientId: string): Promise<Date | null> {
    const [doc, att, deal, event, lead] = await Promise.all([
      this.prisma.clientDocument.findFirst({
        where: { clientId, contentMarkdown: { not: null } },
        orderBy: { updatedAt: 'desc' },
        select: { updatedAt: true },
      }),
      this.prisma.clientAttachment.findFirst({
        where: { clientId, includeInAi: true, extractedText: { not: null } },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      }),
      this.prisma.deal.findFirst({
        where: { clientId },
        orderBy: { updatedAt: 'desc' },
        select: { updatedAt: true },
      }),
      this.prisma.businessEvent.findFirst({
        where: { clientId },
        orderBy: { detectedAt: 'desc' },
        select: { detectedAt: true },
      }),
      this.prisma.lead.findFirst({
        where: { clientId },
        select: {
          researchBrief: { select: { createdAt: true } },
          meetings: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: {
              createdAt: true,
              completedAt: true,
              analysis: { select: { createdAt: true } },
            },
          },
          attachments: {
            where: { includeInAi: true, extractedText: { not: null } },
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { createdAt: true },
          },
        },
      }),
    ]);

    const dates: Date[] = [];
    if (doc?.updatedAt) dates.push(doc.updatedAt);
    if (att?.createdAt) dates.push(att.createdAt);
    if (deal?.updatedAt) dates.push(deal.updatedAt);
    if (event?.detectedAt) dates.push(event.detectedAt);

    if (lead?.researchBrief?.createdAt)
      dates.push(lead.researchBrief.createdAt);
    const m = lead?.meetings?.[0];
    if (m) {
      dates.push(m.completedAt ?? m.createdAt);
      if (m.analysis?.createdAt) dates.push(m.analysis.createdAt);
    }
    if (lead?.attachments?.[0]?.createdAt) {
      dates.push(lead.attachments[0].createdAt);
    }

    if (!dates.length) return null;
    return dates.reduce((a, b) => (a > b ? a : b));
  }

  async countSources(clientId: string): Promise<number> {
    // Approximate; full gather is authoritative after reindex.
    try {
      const sources = await this.gatherForClient(clientId);
      return sources.length;
    } catch {
      return 0;
    }
  }

  private pushIntelligence(
    chunks: CorpusChunk[],
    clientId: string,
    leadId: string | null,
    ev: {
      id: string;
      title: string;
      type: string;
      category: string;
      summary: string;
      sourceUrl: string | null;
      evidence: unknown;
      detectedAt: Date;
      insight: {
        id: string;
        whyItMatters: string;
        aiSummary: string;
        suggestedAction: string;
        actionType: string;
        importance: number;
        severity: string;
      } | null;
    },
  ) {
    chunks.push({
      clientId,
      leadId,
      sourceType: 'INTELLIGENCE_EVENT',
      sourceId: ev.id,
      title: `Signal: ${ev.title}`,
      text: [
        `Type: ${ev.type}`,
        `Category: ${ev.category}`,
        ev.summary,
        ev.sourceUrl ? `Source: ${ev.sourceUrl}` : '',
        ev.evidence && typeof ev.evidence === 'object'
          ? `Evidence: ${JSON.stringify(ev.evidence).slice(0, 4000)}`
          : '',
      ]
        .filter(Boolean)
        .join('\n'),
      updatedAt: ev.detectedAt.toISOString(),
    });

    if (ev.insight) {
      const i = ev.insight;
      chunks.push({
        clientId,
        leadId,
        sourceType: 'INTELLIGENCE_INSIGHT',
        sourceId: i.id,
        title: `Opportunity: ${ev.title}`,
        text: [
          i.whyItMatters,
          i.aiSummary,
          i.suggestedAction,
          `Action type: ${i.actionType}`,
          `Importance: ${i.importance}`,
          `Severity: ${i.severity}`,
        ].join('\n'),
      });
    }
  }
}
