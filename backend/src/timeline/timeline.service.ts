import { Injectable } from '@nestjs/common';
import { LeadActivityType, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export type ActivityMetadata = {
  clientId?: string;
  documentId?: string;
  attachmentId?: string;
  slot?: string;
  mergeKey?: string | null;
  filename?: string;
  action?: string;
};

@Injectable()
export class TimelineService {
  constructor(private readonly prisma: PrismaService) {}

  record(
    leadId: string,
    type: LeadActivityType,
    title: string,
    description?: string,
    metadata?: Prisma.InputJsonValue,
  ) {
    return this.prisma.leadActivity.create({
      data: { leadId, type, title, description, metadata },
    });
  }

  findByLead(leadId: string) {
    return this.prisma.leadActivity.findMany({
      where: { leadId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async recordForClient(
    clientId: string,
    type: LeadActivityType,
    title: string,
    description?: string,
    metadata?: ActivityMetadata,
  ) {
    const lead = await this.prisma.lead.findFirst({
      where: { clientId },
      select: { id: true },
    });
    if (!lead) return null;
    return this.record(lead.id, type, title, description, metadata);
  }
  findByClient(clientId: string) {
    return this.prisma.leadActivity.findMany({
      where: { lead: { clientId } },
      orderBy: { createdAt: 'desc' },
    });
  }
}
