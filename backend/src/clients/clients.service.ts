import { Inject, Injectable, NotFoundException, forwardRef } from '@nestjs/common';
import {
  ClientEngagementStage,
  DealStage,
  LeadActivityType,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { TimelineService } from '../timeline/timeline.service';
import { WorkflowOrchestratorService } from '../orchestrator/workflow-orchestrator.service';
import { DiscoveryWorkflowService } from '../workflows/discovery.workflow';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';
import { computeWorkspaceStatus } from './workspace-status.util';

const sourceLeadSelect = {
  id: true,
  companyName: true,
  contactName: true,
  email: true,
  status: true,
  pipelineStage: true,
  archiveOutcome: true,
  source: true,
  createdAt: true,
  researchBrief: {
    select: {
      riskLevel: true,
      riskSummary: true,
      risks: true,
    },
  },
  activities: { orderBy: { createdAt: 'desc' as const } },
} as const;

@Injectable()
export class ClientsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly timeline: TimelineService,
    private readonly discoveryWorkflow: DiscoveryWorkflowService,
    @Inject(forwardRef(() => WorkflowOrchestratorService))
    private readonly orchestrator: WorkflowOrchestratorService,
  ) {}

  findAll() {
    return this.prisma.client
      .findMany({
        where: {
          OR: [
            { sourceLead: null },
            { sourceLead: { pipelineStage: 'CLIENT' } },
          ],
        },
        include: {
          sourceLead: {
            select: {
              ...sourceLeadSelect,
              activities: { orderBy: { createdAt: 'desc' }, take: 1 },
            },
          },
          documents: {
            select: { slot: true, mergeKey: true, kind: true },
          },
          attachments: {
            select: { slot: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      })
      .then((clients) =>
        clients.map((client) => {
          const { documents, attachments, sourceLead, ...rest } = client;
          const lastActivityAt =
            sourceLead?.activities?.[0]?.createdAt ?? rest.updatedAt;
          const leadSummary = sourceLead
            ? (() => {
                const { activities: _activities, ...leadRest } = sourceLead;
                return leadRest;
              })()
            : null;
          return {
            ...rest,
            sourceLead: leadSummary,
            lastActivityAt,
            workspace: computeWorkspaceStatus(documents, attachments),
          };
        }),
      );
  }

  async findOne(id: string) {
    const client = await this.prisma.client.findUnique({
      where: { id },
      include: {
        contacts: { orderBy: { createdAt: 'desc' } },
        deals: { orderBy: { createdAt: 'desc' } },
        documents: { orderBy: { updatedAt: 'desc' } },
        sourceLead: {
          select: {
            ...sourceLeadSelect,
            activities: { orderBy: { createdAt: 'desc' } },
          },
        },
      },
    });
    if (!client) {
      throw new NotFoundException(`Client with id "${id}" not found`);
    }
    return client;
  }

  create(dto: CreateClientDto) {
    return this.prisma.client.create({ data: dto });
  }

  async update(id: string, dto: UpdateClientDto) {
    const existing = await this.findOne(id);
    const updated = await this.prisma.client.update({
      where: { id },
      data: dto,
    });

    if (
      dto.engagementStage &&
      dto.engagementStage !== existing.engagementStage
    ) {
      if (
        dto.engagementStage === ClientEngagementStage.WON ||
        dto.engagementStage === ClientEngagementStage.LOST
      ) {
        const dealStage =
          dto.engagementStage === ClientEngagementStage.WON
            ? DealStage.WON
            : DealStage.LOST;
        await this.prisma.deal.updateMany({
          where: {
            clientId: id,
            stage: { notIn: [DealStage.WON, DealStage.LOST] },
          },
          data: { stage: dealStage },
        });
      }

      if (
        dto.engagementStage === ClientEngagementStage.WON &&
        existing.engagementStage !== ClientEngagementStage.WON
      ) {
        try {
          await this.discoveryWorkflow.seedWorkOnWon(id);
        } catch (err) {
          // Won still succeeds if AI seed fails (e.g. no API key)
          console.error('seedWorkOnWon failed', err);
        }
        try {
          await this.orchestrator.onClientWon(id);
        } catch (err) {
          console.error('onClientWon failed', err);
        }
      }

      if (existing.sourceLead?.id) {
        const labels: Record<ClientEngagementStage, string> = {
          PROPOSAL: 'Developing proposal',
          WON: 'Won',
          LOST: 'Lost',
          CLOSED: 'Closed',
        };
        await this.timeline.record(
          existing.sourceLead.id,
          LeadActivityType.ENGAGEMENT_CHANGED,
          `Client marked ${labels[dto.engagementStage]}`,
          updated.name,
        );
      }
    }

    return updated;
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.client.delete({ where: { id } });
  }
}
