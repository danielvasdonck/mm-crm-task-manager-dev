import { Injectable, NotFoundException } from '@nestjs/common';
import {
  ClientEngagementStage,
  DealStage,
  LeadActivityType,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { TimelineService } from '../timeline/timeline.service';
import { ClientsService } from '../clients/clients.service';
import { CreateDealDto } from './dto/create-deal.dto';
import { UpdateDealDto } from './dto/update-deal.dto';

const dealInclude = {
  client: { select: { id: true, name: true } },
  owner: { select: { id: true, name: true, email: true } },
};

@Injectable()
export class DealsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly timeline: TimelineService,
    private readonly clients: ClientsService,
  ) {}

  findAll() {
    return this.prisma.deal.findMany({
      include: dealInclude,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const deal = await this.prisma.deal.findUnique({
      where: { id },
      include: dealInclude,
    });
    if (!deal) {
      throw new NotFoundException(`Deal with id "${id}" not found`);
    }
    return deal;
  }

  async create(dto: CreateDealDto, actorId?: string) {
    const client = await this.prisma.client.findUnique({
      where: { id: dto.clientId },
    });
    if (!client) {
      throw new NotFoundException(`Client with id "${dto.clientId}" not found`);
    }
  
    return this.prisma.deal.create({
      data: {
        clientId: dto.clientId,
        title: dto.title,
        value: dto.value,
        stage: dto.stage ?? DealStage.LEAD,
        ownerId: dto.ownerId ?? actorId,
        probability: dto.probability,
        currency: dto.currency ?? 'JPY',
        expectedCloseDate: dto.expectedCloseDate
          ? new Date(dto.expectedCloseDate)
          : undefined,
        stageHistory: {
          create: {
            fromStage: null,
            toStage: dto.stage ?? DealStage.LEAD,
            changedById: actorId,
          },
        },
      },
      include: dealInclude,
    });
  }

  async update(id: string, dto: UpdateDealDto, actorId?: string) {
    const existing = await this.findOne(id);
    const updated = await this.prisma.deal.update({
      where: { id },
      data: {
        title: dto.title,
        value: dto.value,
        stage: dto.stage,
        clientId: dto.clientId,
        ownerId: dto.ownerId,
        probability: dto.probability,
        currency: dto.currency,
        ...(dto.expectedCloseDate !== undefined
          ? {
              expectedCloseDate: dto.expectedCloseDate
                ? new Date(dto.expectedCloseDate)
                : null,
            }
          : {}),
        closedAt:
          dto.stage === DealStage.WON || dto.stage === DealStage.LOST
            ? new Date()
            : dto.stage && dto.stage !== existing.stage
              ? null
              : undefined,
      },
      include: dealInclude,
    });
    if (dto.stage && dto.stage !== existing.stage) {
      await this.prisma.dealStageHistory.create({
        data: {
          dealId: id,
          fromStage: existing.stage,
          toStage: dto.stage,
          changedById: actorId,
        },
      });
      await this.syncClientEngagementFromDeal(
        updated.clientId,
        dto.stage,
        updated.title,
      );
    }
    return updated;
  }

  private async syncClientEngagementFromDeal(
    clientId: string,
    dealStage: DealStage,
    dealTitle: string,
  ) {
    if (dealStage !== DealStage.WON && dealStage !== DealStage.LOST) return;

    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      select: { engagementStage: true },
    });
    if (!client) return;

    const target =
      dealStage === DealStage.WON
        ? ClientEngagementStage.WON
        : ClientEngagementStage.LOST;

    if (client.engagementStage === target) return;

    await this.clients.update(clientId, { engagementStage: target });

    await this.timeline.recordForClient(
      clientId,
      LeadActivityType.ENGAGEMENT_CHANGED,
      `Deal "${dealTitle}" marked ${dealStage.toLowerCase()}`,
      'Client engagement synced from pipeline',
    );
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.deal.delete({ where: { id } });
  }
}
