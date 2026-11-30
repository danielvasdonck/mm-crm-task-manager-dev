import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AiContextPreviewService } from '../workflows/ai-context-preview.service';
import { buildClientPlaybook } from './client-playbook.util';
import { buildLeadPlaybook } from './lead-playbook.util';
import type { PlaybookResponse } from './playbook.types';

@Injectable()
export class PlaybookService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly contextPreview: AiContextPreviewService,
  ) {}

  async getLeadPlaybook(leadId: string): Promise<PlaybookResponse> {
    const lead = await this.prisma.lead.findUnique({
      where: { id: leadId },
      include: {
        researchBrief: true,
        meetings: {
          include: { analysis: true },
          orderBy: { createdAt: 'desc' },
        },
        questionnaires: { orderBy: { createdAt: 'desc' }, take: 3 },
      },
    });
    if (!lead) throw new NotFoundException(`Lead "${leadId}" not found`);

    const playbook = buildLeadPlaybook(lead);

    // Enrich research step with AI blockers when relevant
    if (
      playbook.nextStep?.actionType === 'generate_research' &&
      lead.pipelineStage === 'CONTACT'
    ) {
      const preview = await this.contextPreview.previewLeadResearch(leadId, {
        fetchWebsite: false,
      });
      if (!preview.canGenerate) {
        playbook.blockers.push(...preview.blockers);
        playbook.nextStep.blockers = preview.blockers;
        playbook.nextStep.canAct = false;
      }
    }

    return playbook;
  }

  async getClientPlaybook(clientId: string): Promise<PlaybookResponse> {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      include: {
        documents: true,
        attachments: { select: { slot: true } },
      },
    });
    if (!client) throw new NotFoundException(`Client "${clientId}" not found`);

    const playbook = buildClientPlaybook(client);

    if (playbook.nextStep?.actionType === 'generate_proposal') {
      const preview = await this.contextPreview.previewClientProposal(clientId);
      if (!preview.canGenerate) {
        playbook.blockers.push(...preview.blockers);
        playbook.nextStep.blockers = preview.blockers;
        playbook.nextStep.canAct = false;
      }
    }

    return playbook;
  }

  /** Dashboard queue: top stuck leads + clients */
  async getQueue(limit = 10) {
    const [leads, clients] = await Promise.all([
      this.prisma.lead.findMany({
        where: { pipelineStage: { in: ['LEAD', 'CONTACT'] } },
        include: {
          researchBrief: true,
          meetings: {
            include: { analysis: true },
            orderBy: { createdAt: 'desc' },
          },
          questionnaires: { orderBy: { createdAt: 'desc' }, take: 3 },
        },
        orderBy: { updatedAt: 'desc' },
        take: 50,
      }),
      this.prisma.client.findMany({
        where: { engagementStage: { in: ['PROPOSAL', 'WON'] } },
        include: { documents: true, attachments: { select: { slot: true } } },
        orderBy: { updatedAt: 'desc' },
        take: 50,
      }),
    ]);

    const items = [
      ...leads.map((l) => ({
        kind: 'lead' as const,
        id: l.id,
        title: l.companyName,
        playbook: buildLeadPlaybook(l),
      })),
      ...clients.map((c) => ({
        kind: 'client' as const,
        id: c.id,
        title: c.name,
        playbook: buildClientPlaybook(c),
      })),
    ]
      .filter((item) => item.playbook.nextStep?.canAct !== false)
      .filter((item) => item.playbook.nextStep?.actionType !== 'none')
      .slice(0, limit);

    return items;
  }
}
