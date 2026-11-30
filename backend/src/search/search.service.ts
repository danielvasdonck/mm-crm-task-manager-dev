import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export type SearchResultItem = {
  kind: 'lead' | 'client' | 'deal' | 'contact';
  id: string;
  title: string;
  subtitle: string;
  href: string;
};

@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}

  async search(query: string, limit = 12): Promise<SearchResultItem[]> {
    const q = query.trim();
    if (q.length < 2) return [];

    const perKind = Math.max(3, Math.ceil(limit / 4));

    const [leads, clients, deals, contacts] = await Promise.all([
      this.prisma.lead.findMany({
        where: {
          OR: [
            { companyName: { contains: q, mode: 'insensitive' } },
            { contactName: { contains: q, mode: 'insensitive' } },
            { email: { contains: q, mode: 'insensitive' } },
          ],
        },
        take: perKind,
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          companyName: true,
          contactName: true,
          email: true,
        },
      }),
      this.prisma.client.findMany({
        where: {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { industry: { contains: q, mode: 'insensitive' } },
            { website: { contains: q, mode: 'insensitive' } },
          ],
        },
        take: perKind,
        orderBy: { updatedAt: 'desc' },
        select: { id: true, name: true, industry: true },
      }),
      this.prisma.deal.findMany({
        where: { title: { contains: q, mode: 'insensitive' } },
        take: perKind,
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          title: true,
          client: { select: { name: true } },
        },
      }),
      this.prisma.contact.findMany({
        where: {
          OR: [
            { firstName: { contains: q, mode: 'insensitive' } },
            { lastName: { contains: q, mode: 'insensitive' } },
            { email: { contains: q, mode: 'insensitive' } },
          ],
        },
        take: perKind,
        orderBy: { updatedAt: 'desc' },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          clientId: true,
          client: { select: { name: true } },
        },
      }),
    ]);

    const items: SearchResultItem[] = [];

    for (const lead of leads) {
      items.push({
        kind: 'lead',
        id: lead.id,
        title: lead.companyName,
        subtitle: [lead.contactName, lead.email].filter(Boolean).join(' · '),
        href: `/leads/${lead.id}`,
      });
    }

    for (const client of clients) {
      items.push({
        kind: 'client',
        id: client.id,
        title: client.name,
        subtitle: client.industry ?? 'Client',
        href: `/clients/${client.id}`,
      });
    }

    for (const deal of deals) {
      items.push({
        kind: 'deal',
        id: deal.id,
        title: deal.title,
        subtitle: deal.client.name,
        href: `/deals`,
      });
    }

    for (const contact of contacts) {
      items.push({
        kind: 'contact',
        id: contact.id,
        title: `${contact.firstName} ${contact.lastName}`.trim(),
        subtitle: [contact.email, contact.client.name].filter(Boolean).join(' · '),
        href: `/clients/${contact.clientId}?tab=contacts`,
      });
    }

    return items.slice(0, limit);
  }
}
