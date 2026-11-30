import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AssignedTaskEntityType,
  AssignedTaskPriority,
  AssignedTaskStatus,
  AssignedTaskType,
  UserRole,
} from '@prisma/client';
import { canAssignTaskTo } from '../auth/task-assignment-policy';
import { Permission, hasPermission } from '../auth/permissions';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAssignedTaskDto } from './dto/create-assigned-task.dto';
import { UpdateAssignedTaskDto } from './dto/update-assigned-task.dto';

const taskInclude = {
  assignee: { select: { id: true, name: true, email: true, role: true } },
  createdBy: { select: { id: true, name: true, email: true } },
  lead: { select: { id: true, companyName: true } },
  client: { select: { id: true, name: true } },
  meeting: { select: { id: true, title: true, leadId: true } },
  deal: { select: { id: true, title: true } },
} as const;

@Injectable()
export class AssignedTasksService {
  constructor(private readonly prisma: PrismaService) {}

  private async validateEntity(dto: CreateAssignedTaskDto) {
    switch (dto.entityType) {
      case AssignedTaskEntityType.LEAD: {
        if (!dto.leadId) {
          throw new BadRequestException('leadId is required for LEAD tasks');
        }
        const lead = await this.prisma.lead.findUnique({
          where: { id: dto.leadId },
        });
        if (!lead) throw new NotFoundException('Lead not found');
        break;
      }
      case AssignedTaskEntityType.CLIENT: {
        if (!dto.clientId) {
          throw new BadRequestException(
            'clientId is required for CLIENT tasks',
          );
        }
        const client = await this.prisma.client.findUnique({
          where: { id: dto.clientId },
        });
        if (!client) throw new NotFoundException('Client not found');
        break;
      }
      case AssignedTaskEntityType.MEETING: {
        if (!dto.meetingId) {
          throw new BadRequestException(
            'meetingId is required for MEETING tasks',
          );
        }
        const meeting = await this.prisma.meeting.findUnique({
          where: { id: dto.meetingId },
        });
        if (!meeting) throw new NotFoundException('Meeting not found');
        if (!dto.leadId) dto.leadId = meeting.leadId;
        break;
      }
      case AssignedTaskEntityType.DEAL: {
        if (!dto.dealId) {
          throw new BadRequestException('dealId is required for DEAL tasks');
        }
        const deal = await this.prisma.deal.findUnique({
          where: { id: dto.dealId },
        });
        if (!deal) throw new NotFoundException('Deal not found');
        if (!dto.clientId) dto.clientId = deal.clientId;
        break;
      }
      default:
        break;
    }
  }

  private async getAssignee(assigneeId: string) {
    const assignee = await this.prisma.user.findUnique({
      where: { id: assigneeId },
    });
    if (!assignee || !assignee.isActive) {
      throw new NotFoundException('Assignee not found');
    }
    return assignee;
  }

  private assertCanAssign(actorRole: UserRole, assigneeRole: UserRole) {
    if (!canAssignTaskTo(actorRole, assigneeRole)) {
      throw new ForbiddenException('You cannot assign tasks to this user');
    }
  }

  private async findTaskOrThrow(id: string) {
    const task = await this.prisma.assignedTask.findUnique({
      where: { id },
      include: taskInclude,
    });
    if (!task) {
      throw new NotFoundException(`Task with id "${id}" not found`);
    }
    return task;
  }

  private assertCanModify(
    actorId: string,
    actorRole: UserRole,
    task: { assigneeId: string },
    permission: Permission,
  ) {
    const isAssignee = task.assigneeId === actorId;
    if (isAssignee && hasPermission(actorRole, permission)) return;
    if (hasPermission(actorRole, Permission.TASKS_MANAGE)) return;
    throw new ForbiddenException('You cannot modify this task');
  }

  findMyTasks(userId: string, status?: AssignedTaskStatus) {
    return this.prisma.assignedTask.findMany({
      where: {
        assigneeId: userId,
        ...(status
          ? { status }
          : { status: { not: AssignedTaskStatus.CANCELLED } }),
      },
      include: taskInclude,
      orderBy: [{ status: 'asc' }, { dueDate: 'asc' }, { createdAt: 'desc' }],
    });
  }

  findTeamTasks(status?: AssignedTaskStatus) {
    return this.prisma.assignedTask.findMany({
      where: {
        ...(status
          ? { status }
          : { status: { not: AssignedTaskStatus.CANCELLED } }),
      },
      include: taskInclude,
      orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
    });
  }

  findByLead(leadId: string) {
    return this.prisma.assignedTask.findMany({
      where: { leadId },
      include: taskInclude,
      orderBy: { createdAt: 'desc' },
    });
  }

  findByClient(clientId: string) {
    return this.prisma.assignedTask.findMany({
      where: { clientId },
      include: taskInclude,
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(
    actorId: string,
    actorRole: UserRole,
    dto: CreateAssignedTaskDto,
  ) {
    const assignee = await this.getAssignee(dto.assigneeId);
    this.assertCanAssign(actorRole, assignee.role);
    await this.validateEntity(dto);

    return this.prisma.assignedTask.create({
      data: {
        title: dto.title,
        description: dto.description,
        type: dto.type,
        priority: dto.priority,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
        assigneeId: dto.assigneeId,
        createdById: actorId,
        entityType: dto.entityType,
        leadId: dto.leadId,
        clientId: dto.clientId,
        meetingId: dto.meetingId,
        dealId: dto.dealId,
      },
      include: taskInclude,
    });
  }

  async update(
    actorId: string,
    actorRole: UserRole,
    id: string,
    dto: UpdateAssignedTaskDto,
  ) {
    const task = await this.findTaskOrThrow(id);
    this.assertCanModify(actorId, actorRole, task, Permission.TASKS_COMPLETE);

    if (dto.assigneeId && dto.assigneeId !== task.assigneeId) {
      if (!hasPermission(actorRole, Permission.TASKS_MANAGE)) {
        throw new ForbiddenException('Only managers can reassign tasks');
      }
      const assignee = await this.getAssignee(dto.assigneeId);
      this.assertCanAssign(actorRole, assignee.role);
    }

    const status = dto.status;
    let completedAt: Date | null | undefined;
    if (status === AssignedTaskStatus.DONE) {
      completedAt = new Date();
    } else if (status !== undefined) {
      completedAt = null;
    } else {
      completedAt = undefined;
    }

    return this.prisma.assignedTask.update({
      where: { id },
      data: {
        title: dto.title,
        description: dto.description,
        status: dto.status,
        priority: dto.priority,
        dueDate: dto.dueDate ? new Date(dto.dueDate) : undefined,
        assigneeId: dto.assigneeId,
        ...(completedAt !== undefined ? { completedAt } : {}),
      },
      include: taskInclude,
    });
  }

  async complete(actorId: string, actorRole: UserRole, id: string) {
    return this.update(actorId, actorRole, id, {
      status: AssignedTaskStatus.DONE,
    });
  }

  async remove(actorId: string, actorRole: UserRole, id: string) {
    const task = await this.findTaskOrThrow(id);
    if (!hasPermission(actorRole, Permission.TASKS_MANAGE)) {
      throw new ForbiddenException('You cannot cancel this task');
    }

    return this.prisma.assignedTask.update({
      where: { id },
      data: { status: AssignedTaskStatus.CANCELLED },
      include: taskInclude,
    });
  }

  async createSystemTask(data: {
    assigneeId: string;
    title: string;
    description?: string;
    type: AssignedTaskType;
    entityType: AssignedTaskEntityType;
    leadId?: string;
    clientId?: string;
    meetingId?: string;
    dealId?: string;
    priority?: AssignedTaskPriority;
    status?: AssignedTaskStatus;
    linkedDocumentId?: string;
    linkedResearchBriefId?: string;
    linkedMeetingId?: string;
    linkedQuestionnaireId?: string;
  }) {
    const existing = await this.prisma.assignedTask.findFirst({
      where: {
        type: data.type,
        leadId: data.leadId ?? null,
        clientId: data.clientId ?? null,
        title: data.title,
        status: {
          in: [
            AssignedTaskStatus.TODO,
            AssignedTaskStatus.IN_PROGRESS,
            AssignedTaskStatus.BLOCKED,
          ],
        },
      },
    });
    if (existing) return existing;

    const createdById = await this.findSystemActorId();

    return this.prisma.assignedTask.create({
      data: {
        title: data.title,
        description: data.description,
        type: data.type,
        priority: data.priority ?? AssignedTaskPriority.MEDIUM,
        status: data.status ?? AssignedTaskStatus.TODO,
        assigneeId: data.assigneeId,
        createdById,
        entityType: data.entityType,
        leadId: data.leadId,
        clientId: data.clientId,
        meetingId: data.meetingId,
        dealId: data.dealId,
        linkedDocumentId: data.linkedDocumentId,
        linkedResearchBriefId: data.linkedResearchBriefId,
        linkedMeetingId: data.linkedMeetingId,
        linkedQuestionnaireId: data.linkedQuestionnaireId,
      },
      include: taskInclude,
    });
  }

  async completeOpenTasksForArtifact(params: {
    leadId?: string;
    clientId?: string;
    documentId?: string;
    researchBriefId?: string;
    linkedMeetingId?: string;
    linkedQuestionnaireId?: string;
    types?: AssignedTaskType[];
  }) {
    await this.prisma.assignedTask.updateMany({
      where: {
        status: {
          in: [AssignedTaskStatus.TODO, AssignedTaskStatus.IN_PROGRESS],
        },
        ...(params.leadId ? { leadId: params.leadId } : {}),
        ...(params.clientId ? { clientId: params.clientId } : {}),
        ...(params.documentId ? { linkedDocumentId: params.documentId } : {}),
        ...(params.researchBriefId
          ? { linkedResearchBriefId: params.researchBriefId }
          : {}),
        ...(params.linkedMeetingId
          ? { linkedMeetingId: params.linkedMeetingId }
          : {}),
        ...(params.linkedQuestionnaireId
          ? { linkedQuestionnaireId: params.linkedQuestionnaireId }
          : {}),
        ...(params.types?.length ? { type: { in: params.types } } : {}),
      },
      data: {
        status: AssignedTaskStatus.DONE,
        completedAt: new Date(),
      },
    });
  }

  private async findSystemActorId() {
    const admin = await this.prisma.user.findFirst({
      where: {
        isActive: true,
        role: { in: [UserRole.SUPER_ADMIN, UserRole.ADMIN] },
      },
      orderBy: { createdAt: 'asc' },
    });
    if (!admin) {
      throw new NotFoundException('No active admin user for system tasks');
    }
    return admin.id;
  }

  getWorkload() {
    return this.prisma.lead.findMany({
      where: {
        pipelineStage: { not: 'ARCHIVED' },
        OR: [
          { members: { some: {} } },
          {
            assignedTasks: {
              some: { status: { notIn: ['DONE', 'CANCELLED'] } },
            },
          },
        ],
      },
      select: {
        id: true,
        companyName: true,
        pipelineStage: true,
        status: true,
        updatedAt: true,
        members: {
          include: {
            user: { select: { id: true, name: true, role: true } },
          },
        },
        assignedTasks: {
          where: { status: { notIn: ['DONE', 'CANCELLED'] } },
          include: { assignee: { select: { id: true, name: true } } },
        },
      },
      orderBy: { updatedAt: 'desc' },
      take: 20,
    });
  }
}
