import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Permission } from '../auth/permissions';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { DiscoveryWorkflowService } from '../workflows/discovery.workflow';
import { ReviewQueueService } from './review-queue.service';
import { WorkflowOrchestratorService } from './workflow-orchestrator.service';

type AuthRequest = { user: { userId: string; role: UserRole } };

@Controller('orchestrator')
export class OrchestratorController {
  constructor(
    private readonly orchestrator: WorkflowOrchestratorService,
    private readonly reviewQueue: ReviewQueueService,
    private readonly discovery: DiscoveryWorkflowService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('review-queue')
  @RequirePermissions(Permission.TASKS_READ)
  getReviewQueue(@Req() req: AuthRequest) {
    return this.reviewQueue.getReviewQueue(req.user.userId);
  }

  @Post('research/:leadId/approve')
  @RequirePermissions(Permission.TASKS_COMPLETE)
  async approveResearch(
    @Req() req: AuthRequest,
    @Param('leadId') leadId: string,
  ) {
    const brief = await this.discovery.approveResearch(leadId);
    await this.orchestrator.onArtifactApproved({
      actorId: req.user.userId,
      leadId,
      researchBriefId: brief.id,
    });
    return { ok: true, briefId: brief.id };
  }

  @Post('documents/:documentId/approve')
  @RequirePermissions(Permission.TASKS_COMPLETE)
  async approveDocument(
    @Req() req: AuthRequest,
    @Param('documentId') documentId: string,
  ) {
    const doc = await this.reviewQueue.getDocument(documentId);
    await this.orchestrator.onArtifactApproved({
      actorId: req.user.userId,
      clientId: doc.clientId,
      documentId: doc.id,
    });
    return { ok: true, documentId: doc.id };
  }

  @Post('analysis/:analysisId/approve')
  @RequirePermissions(Permission.TASKS_COMPLETE)
  async approveAnalysis(
    @Req() req: AuthRequest,
    @Param('analysisId') analysisId: string,
  ) {
    const analysis = await this.reviewQueue.getAnalysis(analysisId);
    await this.orchestrator.onArtifactApproved({
      actorId: req.user.userId,
      leadId: analysis.meeting.leadId,
      analysisId: analysis.id,
    });
    return { ok: true, analysisId: analysis.id };
  }

  @Post('questionnaires/:questionnaireId/approve')
  @RequirePermissions(Permission.TASKS_COMPLETE)
  async approveQuestionnaire(
    @Req() req: AuthRequest,
    @Param('questionnaireId') questionnaireId: string,
  ) {
    const updated = await this.discovery.approveQuestionnaire(questionnaireId);
    await this.orchestrator.onArtifactApproved({
      actorId: req.user.userId,
      leadId: updated.leadId,
      questionnaireId: updated.id,
    });
    return { ok: true, questionnaireId: updated.id };
  }

  @Post('follow-up/:leadId/approve')
  @RequirePermissions(Permission.TASKS_COMPLETE)
  async approveFollowUp(
    @Param('leadId') leadId: string,
    @Body() body: { questionnaireId?: string },
  ) {
    await this.orchestrator.onFollowUpReviewed(leadId, body.questionnaireId);
    return { ok: true };
  }

  @Post('leads/:leadId/advance')
  @RequirePermissions(Permission.TASKS_MANAGE)
  advanceLead(@Param('leadId') leadId: string) {
    return this.orchestrator.advanceLead(leadId);
  }

  @Post('clients/:clientId/advance')
  @RequirePermissions(Permission.TASKS_MANAGE)
  advanceClient(@Param('clientId') clientId: string) {
    return this.orchestrator.advanceClient(clientId);
  }

  @Post('clients/:clientId/automation')
  @RequirePermissions(Permission.CLIENTS_WRITE)
  async setClientAutomation(
    @Param('clientId') clientId: string,
    @Body() body: { enabled: boolean },
  ) {
    return this.prisma.client.update({
      where: { id: clientId },
      data: { automationEnabled: body.enabled },
      select: { id: true, automationEnabled: true },
    });
  }
}
