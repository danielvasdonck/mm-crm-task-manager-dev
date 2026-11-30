import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { WatchCadence } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateWatchScheduleDto } from './dto/update-watch-schedule.dto';
import {
  computeNextRunAt,
  defaultWatchSchedule,
  formatScheduleLabel,
  scheduleFromWatch,
  validateWatchSchedule,
} from './utils/watch-schedule.util';

type WatchRecord = {
  id: string;
  enabled: boolean;
  cadence: WatchCadence;
  scheduleHour: number;
  scheduleMinute: number;
  scheduleWeekday: number | null;
  timezone: string;
  nextRunAt: Date | null;
  lastScannedAt: Date | null;
  lastSnapshotHash: string | null;
  createdAt: Date;
};

@Injectable()
export class CompanyWatchService {
  constructor(private readonly prisma: PrismaService) {}

  private scheduleDefaults() {
    const d = defaultWatchSchedule();
    return {
      cadence: d.cadence,
      scheduleHour: d.scheduleHour,
      scheduleMinute: d.scheduleMinute,
      scheduleWeekday: d.scheduleWeekday,
      timezone: d.timezone,
      nextRunAt: computeNextRunAt(d),
    };
  }

  async ensureWatchForClient(clientId: string) {
    const defaults = this.scheduleDefaults();
    const existing = await this.prisma.companyWatch.findUnique({
      where: { clientId },
    });
    if (!existing) {
      return this.prisma.companyWatch.create({
        data: { clientId, enabled: true, ...defaults },
      });
    }
    return this.prisma.companyWatch.update({
      where: { clientId },
      data: {
        enabled: true,
        nextRunAt: computeNextRunAt(scheduleFromWatch(existing)),
      },
    });
  }

  async ensureWatchForLead(leadId: string) {
    const defaults = this.scheduleDefaults();
    const existing = await this.prisma.companyWatch.findUnique({
      where: { leadId },
    });
    if (!existing) {
      return this.prisma.companyWatch.create({
        data: { leadId, enabled: true, ...defaults },
      });
    }
    return this.prisma.companyWatch.update({
      where: { leadId },
      data: {
        enabled: true,
        nextRunAt: computeNextRunAt(scheduleFromWatch(existing)),
      },
    });
  }

  async setEnabled(watchId: string, enabled: boolean) {
    const watch = await this.prisma.companyWatch.findUnique({
      where: { id: watchId },
    });
    if (!watch) throw new NotFoundException(`Watch "${watchId}" not found`);

    const updated = await this.prisma.companyWatch.update({
      where: { id: watchId },
      data: {
        enabled,
        ...(enabled
          ? { nextRunAt: computeNextRunAt(scheduleFromWatch(watch)) }
          : {}),
      },
    });
    return this.toStatus(updated);
  }

  async updateSchedule(watchId: string, dto: UpdateWatchScheduleDto) {
    const watch = await this.prisma.companyWatch.findUnique({
      where: { id: watchId },
    });
    if (!watch) throw new NotFoundException(`Watch "${watchId}" not found`);

    const schedule = scheduleFromWatch({
      cadence: dto.cadence,
      scheduleHour: dto.scheduleHour,
      scheduleMinute: dto.scheduleMinute,
      scheduleWeekday:
        dto.cadence === WatchCadence.WEEKLY
          ? (dto.scheduleWeekday ?? watch.scheduleWeekday ?? 1)
          : null,
      timezone: dto.timezone?.trim() || watch.timezone,
    });
    validateWatchSchedule(schedule);

    const updated = await this.prisma.companyWatch.update({
      where: { id: watchId },
      data: {
        ...schedule,
        nextRunAt: computeNextRunAt(schedule),
      },
    });
    return this.toStatus(updated);
  }

  async markScanned(watchId: string) {
    const watch = await this.prisma.companyWatch.findUnique({
      where: { id: watchId },
    });
    if (!watch) return;
    const now = new Date();
    await this.prisma.companyWatch.update({
      where: { id: watchId },
      data: {
        lastScannedAt: now,
        nextRunAt: computeNextRunAt(scheduleFromWatch(watch), now),
      },
    });
  }

  async findByClient(clientId: string) {
    return this.prisma.companyWatch.findUnique({ where: { clientId } });
  }

  async findByLead(leadId: string) {
    return this.prisma.companyWatch.findUnique({ where: { leadId } });
  }

  async listActiveWatches() {
    const watches = await this.prisma.companyWatch.findMany({
      where: { enabled: true },
      orderBy: { updatedAt: 'desc' },
      include: {
        client: { select: { id: true, name: true, website: true } },
        lead: { select: { id: true, companyName: true, website: true } },
      },
    });

    return watches.map((w) => ({
      ...this.toStatus(w),
      companyName: w.client?.name ?? w.lead?.companyName ?? 'Unknown',
      website: w.client?.website ?? w.lead?.website ?? null,
      entity: w.client
        ? { kind: 'client' as const, id: w.client.id }
        : w.lead
          ? { kind: 'lead' as const, id: w.lead.id }
          : null,
    }));
  }

  toStatus(watch: WatchRecord) {
    const schedule = scheduleFromWatch(watch);
    return {
      id: watch.id,
      enabled: watch.enabled,
      cadence: watch.cadence,
      scheduleHour: watch.scheduleHour,
      scheduleMinute: watch.scheduleMinute,
      scheduleWeekday: watch.scheduleWeekday,
      timezone: watch.timezone,
      scheduleLabel: formatScheduleLabel(schedule),
      nextRunAt: watch.nextRunAt,
      lastScannedAt: watch.lastScannedAt,
      hasBaseline: Boolean(watch.lastSnapshotHash),
      createdAt: watch.createdAt,
    };
  }

  async listClientsForIntelligence() {
    const clients = await this.prisma.client.findMany({
      where: {
        OR: [
          { sourceLead: null },
          { sourceLead: { pipelineStage: 'CLIENT' } },
        ],
      },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        website: true,
        engagementStage: true,
        companyWatch: true,
      },
    });

    return clients.map((c) => ({
      id: c.id,
      name: c.name,
      website: c.website,
      engagementStage: c.engagementStage,
      watch: c.companyWatch ? this.toStatus(c.companyWatch) : null,
    }));
  }

  async listDueWatches(now = new Date()) {
    return this.prisma.companyWatch.findMany({
      where: {
        enabled: true,
        OR: [{ nextRunAt: { lte: now } }, { nextRunAt: null }],
      },
      include: {
        lead: { select: { id: true, companyName: true, website: true } },
        client: { select: { id: true, name: true, website: true } },
      },
    });
  }
}
