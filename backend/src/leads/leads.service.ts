import { Injectable, NotFoundException } from '@nestjs/common';
import { LeadActivityType, LeadStatus, Prisma, AssignedTaskStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { TimelineService } from '../timeline/timeline.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { ConflictException } from '@nestjs/common';

const leadDetailInclude = {
  client: { include: { contacts: true } },
  researchBrief: true,
  meetings: {
    include: { analysis: true },
    orderBy: { createdAt: 'desc' as const },
  },
  questionnaires: { orderBy: { createdAt: 'desc' as const } },
  activities: { orderBy: { createdAt: 'desc' as const } },
  members: {
    include: {
      user: { select: { id: true, name: true, email: true, role: true } },
    },
  },
  assignedTasks: {
    where: {
      status: {
        notIn: [AssignedTaskStatus.DONE, AssignedTaskStatus.CANCELLED],
      },
    },
    include: {
      assignee: { select: { id: true, name: true, email: true, role: true } },
    },
    orderBy: { createdAt: 'desc' as const },
  },
};

export interface CreateLeadFromGmailInput {
  companyName: string;
  contactName: string;
  email: string;
  website?: string;
  summary?: string;
  source?: string;
  gmailMessageId: string;
  gmailThreadId?: string;
}

@Injectable()
export class LeadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly timeline: TimelineService,
  ) {}

  findAll(filters: { status?: LeadStatus; search?: string }) {
    const where: Prisma.LeadWhereInput = {};

    if (filters.status) where.status = filters.status;
    if (filters.search) {
      where.OR = [
        { companyName: { contains: filters.search, mode: 'insensitive' } },
        { contactName: { contains: filters.search, mode: 'insensitive' } },
        { email: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return this.prisma.lead.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        researchBrief: {
          select: {
            riskLevel: true,
            riskSummary: true,
            risks: true,
          },
        },
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, role: true } }
          },
        },
        assignedTasks: {
          where: { status: { notIn: ['DONE', 'CANCELLED'] } },
          include: { assignee: { select: { id: true, name: true } } },
        },
      },
    });
  }

  async findOne(id: string) {
    const lead = await this.prisma.lead.findUnique({
      where: { id },
      include: leadDetailInclude,
    });
    if (!lead) throw new NotFoundException(`Lead "${id}" not found`);
    const possibleDuplicates = await this.findPossibleDuplicates(
      lead.email,
      lead.id,
    );
    return { ...lead, possibleDuplicates };
  }

  async create(dto: CreateLeadDto) {
    const duplicates = await this.findPossibleDuplicates(dto.email);
    const lead = await this.prisma.lead.create({ data: dto });
    await this.timeline.record(
      lead.id,
      LeadActivityType.LEAD_RECEIVED,
      'Lead received',
      `${lead.companyName} — ${lead.contactName}`,
    );
    return { lead, possibleDuplicates: duplicates };
  }

  findPossibleDuplicates(email: string, excludeLeadId?: string) {
    const normalized = email.trim().toLowerCase();
    if (!normalized) return Promise.resolve([]);

    return this.prisma.lead.findMany({
      where: {
        email: { equals: normalized, mode: 'insensitive' },
        ...(excludeLeadId ? { id: { not: excludeLeadId } } : {}),
        pipelineStage: { not: 'ARCHIVED' },
      },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true,
        companyName: true,
        contactName: true,
        email: true,
        status: true,
        createdAt: true,
      },
    });
  }

  async update(id: string, dto: UpdateLeadDto) {
    await this.findOne(id);
    return this.prisma.lead.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.lead.delete({ where: { id } });
  }

  findByGmailMessageId(gmailMessageId: string) {
    return this.prisma.lead.findUnique({ where: { gmailMessageId } });
  }
  async createFromGmail(dto: CreateLeadFromGmailInput) {
    const emailDuplicates = await this.findPossibleDuplicates(dto.email);
    const existing = await this.findByGmailMessageId(dto.gmailMessageId);
    if (existing) {
      throw new ConflictException(
        `Email already imported as lead ${existing.id}`,
      );
    }

    const lead = await this.prisma.lead.create({
      data: {
        companyName: dto.companyName,
        contactName: dto.contactName,
        email: dto.email,
        summary: dto.summary,
        website: dto.website,
        source: dto.source ?? 'gmail',
        status: LeadStatus.NEW,
        gmailMessageId: dto.gmailMessageId,
        gmailThreadId: dto.gmailThreadId,
      },
    });

    await this.timeline.record(
      lead.id,
      LeadActivityType.LEAD_RECEIVED,
      dto.source === 'gmail-calcom'
        ? 'Lead received via Gmail (cal.com booking)'
        : 'Lead received via Gmail',
      dto.summary?.slice(0, 200),
      {
        gmailMessageId: dto.gmailMessageId,
        gmailThreadId: dto.gmailThreadId ?? null,
        source: dto.source ?? 'gmail',
      },
    );

    return { lead, possibleDuplicates: emailDuplicates };
  }
}
