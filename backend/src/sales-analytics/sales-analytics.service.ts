import { Injectable } from '@nestjs/common';
import { DealStage, Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  effectiveProbability,
  isOpenStage,
  STAGE_WIN_PROBABILITY,
} from './stage-weights';

type DateRange = { from?: Date; to?: Date };

@Injectable()
export class SalesAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  private dealScope(
    actorId: string,
    actorRole: UserRole,
  ): Prisma.DealWhereInput {
    if (actorRole === UserRole.USER) return { ownerId: actorId };
    return {};
  }

  async getSummary(actorId: string, actorRole: UserRole, range?: DateRange) {
    const scope = this.dealScope(actorId, actorRole);
    const closedFilter: Prisma.DealWhereInput = {
      ...scope,
      stage: { in: [DealStage.WON, DealStage.LOST] },
      ...(range?.from || range?.to
        ? {
            closedAt: {
              ...(range.from ? { gte: range.from } : {}),
              ...(range.to ? { lte: range.to } : {}),
            },
          }
        : {}),
    };

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentQuarter = Math.floor(now.getMonth() / 3) + 1;
    const quarterStart = new Date(currentYear, (currentQuarter - 1) * 3, 1);
    const quarterEnd = new Date(currentYear, currentQuarter * 3, 0, 23, 59, 59, 999);

    const [won, lost, openDeals, quarterWon, target] = await Promise.all([
      this.prisma.deal.aggregate({
        where: { ...closedFilter, stage: DealStage.WON },
        _sum: { value: true },
        _count: true,
      }),
      this.prisma.deal.aggregate({
        where: { ...closedFilter, stage: DealStage.LOST },
        _sum: { value: true },
        _count: true,
      }),
      this.prisma.deal.findMany({
        where: {
          ...scope,
          stage: { notIn: [DealStage.WON, DealStage.LOST] },
        },
        select: { value: true, stage: true, probability: true },
      }),
      this.prisma.deal.aggregate({
        where: {
          ...scope,
          stage: DealStage.WON,
          closedAt: { gte: quarterStart, lte: quarterEnd },
        },
        _sum: { value: true },
      }),
      this.prisma.salesTarget.findFirst({
        where: {
          userId: actorRole === UserRole.USER ? actorId : null,
          year: currentYear,
          quarter: currentQuarter,
        },
      }),
    ]);

    const wonCount = won._count;
    const lostCount = lost._count;
    const winRate =
      wonCount + lostCount > 0 ? wonCount / (wonCount + lostCount) : null;

    let pipelineTotal = 0;
    let weightedPipeline = 0;
    for (const d of openDeals) {
      const v = Number(d.value);
      pipelineTotal += v;
      weightedPipeline +=
        (v * effectiveProbability(d.stage, d.probability)) / 100;
    }

    return {
      wonRevenue: Number(won._sum.value ?? 0),
      lostRevenue: Number(lost._sum.value ?? 0),
      wonCount,
      lostCount,
      winRate,
      openDealCount: openDeals.length,
      pipelineTotal,
      weightedPipeline,
      quarterTarget: target ? Number(target.amount) : null,
      quarterWonRevenue: Number(quarterWon._sum.value ?? 0),
      stageWeights: STAGE_WIN_PROBABILITY,
    };
  }

  async getForecast(actorId: string, actorRole: UserRole, months = 6) {
    const scope = this.dealScope(actorId, actorRole);
    const deals = await this.prisma.deal.findMany({
      where: {
        ...scope,
        stage: { notIn: [DealStage.WON, DealStage.LOST] },
        expectedCloseDate: { not: null },
      },
      select: {
        value: true,
        stage: true,
        probability: true,
        expectedCloseDate: true,
      },
    });

    const buckets = new Map<
      string,
      { raw: number; weighted: number; count: number }
    >();
    const now = new Date();

    for (let i = 0; i < months; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      buckets.set(key, { raw: 0, weighted: 0, count: 0 });
    }

    for (const deal of deals) {
      if (!deal.expectedCloseDate) continue;
      const d = deal.expectedCloseDate;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!buckets.has(key)) continue;
      const v = Number(deal.value);
      const w = (v * effectiveProbability(deal.stage, deal.probability)) / 100;
      const b = buckets.get(key)!;
      b.raw += v;
      b.weighted += w;
      b.count += 1;
    }

    return Array.from(buckets.entries()).map(([month, data]) => ({
      month,
      ...data,
    }));
  }

  async getRepPerformance(
    actorId: string,
    actorRole: UserRole,
    range?: DateRange,
  ) {
    if (actorRole === UserRole.USER) {
      const user = await this.prisma.user.findUnique({
        where: { id: actorId },
        select: { id: true, name: true, email: true, role: true },
      });
      if (!user) return [];
      return [
        {
          user,
          ...(await this.repStats(actorId, range)),
        },
      ];
    }

    const owners = await this.prisma.user.findMany({
      where: { isActive: true },
      select: { id: true, name: true, email: true, role: true },
      orderBy: { name: 'asc' },
    });

    const rows = await Promise.all(
      owners.map(async (u) => ({
        user: u,
        ...(await this.repStats(u.id, range)),
      })),
    );

    return rows.filter(
      (r) => r.wonRevenue > 0 || r.pipelineTotal > 0 || r.openDealCount > 0,
    );
  }
  async upsertTarget(dto: {
    userId?: string;
    year: number;
    quarter: number;
    amount: number;
    currency?: string;
  }) {
    const userId = dto.userId ?? null;
  
    const existing = await this.prisma.salesTarget.findFirst({
      where: {
        userId,
        year: dto.year,
        quarter: dto.quarter,
      },
    });
  
    if (existing) {
      return this.prisma.salesTarget.update({
        where: { id: existing.id },
        data: {
          amount: dto.amount,
          currency: dto.currency ?? 'JPY',
        },
      });
    }
  
    return this.prisma.salesTarget.create({
      data: {
        userId,
        year: dto.year,
        quarter: dto.quarter,
        amount: dto.amount,
        currency: dto.currency ?? 'JPY',
      },
    });
  }

  private async repStats(userId: string, range?: DateRange) {
    const base = { ownerId: userId };
    const closedRange =
      range?.from || range?.to
        ? {
            closedAt: {
              ...(range.from ? { gte: range.from } : {}),
              ...(range.to ? { lte: range.to } : {}),
            },
          }
        : {};

    const [won, openDeals] = await Promise.all([
      this.prisma.deal.aggregate({
        where: { ...base, stage: DealStage.WON, ...closedRange },
        _sum: { value: true },
        _count: true,
      }),
      this.prisma.deal.findMany({
        where: { ...base, stage: { notIn: [DealStage.WON, DealStage.LOST] } },
        select: { value: true, stage: true, probability: true },
      }),
    ]);

    let pipelineTotal = 0;
    let weightedPipeline = 0;
    for (const d of openDeals) {
      const v = Number(d.value);
      pipelineTotal += v;
      weightedPipeline +=
        (v * effectiveProbability(d.stage, d.probability)) / 100;
    }

    return {
      wonRevenue: Number(won._sum.value ?? 0),
      wonCount: won._count,
      openDealCount: openDeals.length,
      pipelineTotal,
      weightedPipeline,
    };
  }

  async getPipelineByStage(actorId: string, actorRole: UserRole) {
    const scope = this.dealScope(actorId, actorRole);
    const deals = await this.prisma.deal.groupBy({
      by: ['stage'],
      where: scope,
      _sum: { value: true },
      _count: true,
    });

    return deals.map((d) => ({
      stage: d.stage,
      count: d._count,
      value: Number(d._sum.value ?? 0),
      isOpen: isOpenStage(d.stage),
    }));
  }

  async getWonTrend(actorId: string, actorRole: UserRole, months = 12) {
    const scope = this.dealScope(actorId, actorRole);
    const from = new Date();
    from.setMonth(from.getMonth() - months + 1);
    from.setDate(1);

    const deals = await this.prisma.deal.findMany({
      where: {
        ...scope,
        stage: DealStage.WON,
        closedAt: { gte: from },
      },
      select: { value: true, closedAt: true },
    });

    const buckets = new Map<string, number>();
    for (const deal of deals) {
      if (!deal.closedAt) continue;
      const d = deal.closedAt;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      buckets.set(key, (buckets.get(key) ?? 0) + Number(deal.value));
    }

    return Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, revenue]) => ({ month, revenue }));
  }

  async getLeadFunnel() {
    const [total, contact, client, archived] = await Promise.all([
      this.prisma.lead.count({ where: { pipelineStage: 'LEAD' } }),
      this.prisma.lead.count({ where: { pipelineStage: 'CONTACT' } }),
      this.prisma.lead.count({ where: { pipelineStage: 'CLIENT' } }),
      this.prisma.lead.count({ where: { pipelineStage: 'ARCHIVED' } }),
    ]);
    return { total, contact, client, archived };
  }
}
