import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { LeadMemberRole, UserRole } from '@prisma/client';
import { canAssignTaskTo } from '../auth/task-assignment-policy';
import { PrismaService } from '../prisma/prisma.service';
import { AddLeadMemberDto } from './dto/add-lead-member.dto';

const memberInclude = {
  user: { select: { id: true, name: true, email: true, role: true } },
} as const;

@Injectable()
export class LeadMembersService {
  constructor(private readonly prisma: PrismaService) {}

  async findByLead(leadId: string) {
    await this.ensureLead(leadId);
    return this.prisma.leadMember.findMany({
      where: { leadId },
      include: memberInclude,
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
    });
  }

  async add(actorRole: UserRole, leadId: string, dto: AddLeadMemberDto) {
    await this.ensureLead(leadId);

    const user = await this.prisma.user.findUnique({
      where: { id: dto.userId },
    });
    if (!user || !user.isActive) {
      throw new NotFoundException('User not found');
    }
    if (!canAssignTaskTo(actorRole, user.role)) {
      throw new ForbiddenException('You cannot assign this user to the lead');
    }

    const existing = await this.prisma.leadMember.findUnique({
      where: { leadId_userId: { leadId, userId: dto.userId } },
    });
    if (existing) throw new ConflictException('User is already on this lead');

    return this.prisma.leadMember.create({
      data: {
        leadId,
        userId: dto.userId,
        role: dto.role ?? LeadMemberRole.CONTRIBUTOR,
      },
      include: memberInclude,
    });
  }

  async remove(actorRole: UserRole, leadId: string, userId: string) {
    if (actorRole === UserRole.USER) {
      throw new ForbiddenException('Only managers can remove lead members');
    }
    const row = await this.prisma.leadMember.findUnique({
      where: { leadId_userId: { leadId, userId } },
    });
    if (!row) throw new NotFoundException('Member not found');
    await this.prisma.leadMember.delete({
      where: { leadId_userId: { leadId, userId } },
    });
    return { removed: true };
  }

  private async ensureLead(leadId: string) {
    const lead = await this.prisma.lead.findUnique({ where: { id: leadId } });
    if (!lead) throw new NotFoundException('Lead not found');
    return lead;
  }
}
