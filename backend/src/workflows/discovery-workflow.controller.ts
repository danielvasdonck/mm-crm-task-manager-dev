import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { AiJobType, UserRole } from '@prisma/client';
import { AiJobsService } from '../ai-jobs/ai-jobs.service';
import { CompanyWatchService } from '../intelligence/company-watch.service';
import { WorkflowOrchestratorService } from '../orchestrator/workflow-orchestrator.service';
import { DiscoveryWorkflowService } from './discovery.workflow';
import { DisqualifyLeadDto } from '../leads/dto/disqualify-lead.dto';
import { CreateMeetingDto } from '../meetings/dto/create-meetings.dto';
import { UpdateMeetingDto } from '../meetings/dto/update-meetings.dto';
import { CompleteMeetingDto } from '../meetings/dto/complete-meetings.dto';
import { UpdateResearchBriefDto } from '../leads/dto/update-research-brief.dto';
import { UpdateQuestionnaireDto } from '../leads/dto/update-questionnaire.dto';
import { GenerateWithContextDto } from './dto/generate-with-context.dto';
import { PreviewResearchContextDto } from './dto/preview-research-context.dto';
import { PreviewProposalContextDto } from './dto/preview-proposal-context.dto';
import { GenerateScopingBriefDto } from './dto/generate-scoping-brief.dto';
import { UpdateDiscoveryAnalysisDto } from '../leads/dto/update-discovery-analysis.dto';
import { GenerateAnalysisDto } from './dto/generate-analysis.dto';
import { GenerateWorkPlanDto } from './dto/generate-work-plan.dto';
import { GenerateReportingSummaryDto } from './dto/generate-reporting-summary.dto';
import { GenerateAdminPackDto } from './dto/generate-admin-pack.dto';
import { Permission } from '../auth/permissions';
import { RequirePermissions } from '../auth/require-permissions.decorator';

type AuthRequest = { user: { userId: string; role: UserRole } };

@Controller()
export class DiscoveryWorkflowController {
  constructor(
    private readonly workflow: DiscoveryWorkflowService,
    private readonly aiJobs: AiJobsService,
    private readonly orchestrator: WorkflowOrchestratorService,
    private readonly watches: CompanyWatchService,
  ) {}

  @Post('leads/:leadId/approve')
  @RequirePermissions(Permission.LEADS_APPROVE)
  async approveLead(@Param('leadId') leadId: string) {
    const lead = await this.workflow.approveLead(leadId);
    await this.orchestrator.onLeadAccepted(leadId);
    await this.watches.ensureWatchForLead(leadId).catch(() => {});
    return lead;
  }

  @Post('leads/:leadId/disqualify')
  @RequirePermissions(Permission.LEADS_APPROVE)
  disqualifyLead(
    @Param('leadId') leadId: string,
    @Body() dto: DisqualifyLeadDto,
  ) {
    return this.workflow.disqualifyLead(leadId, dto);
  }

  @Post('clients/:clientId/reporting-summary/generate')
  @RequirePermissions(Permission.LEADS_RUN_AI)
  generateReportingSummary(
    @Param('clientId') clientId: string,
    @Body() dto: GenerateReportingSummaryDto,
  ) {
    return this.aiJobs.enqueue(
      AiJobType.CLIENT_REPORTING_SUMMARY,
      clientId,
      dto as Record<string, unknown>,
    );
  }

  @Post('leads/:leadId/research/generate')
  @RequirePermissions(Permission.LEADS_RUN_AI)
  async generateResearch(
    @Param('leadId') leadId: string,
    @Body() dto: GenerateWithContextDto,
  ) {
    const preview = await this.workflow.previewLeadResearchContext(leadId, {
      additionalContext: dto.additionalContext,
      fetchWebsite: false,
    });
    if (!preview.canGenerate) {
      throw new BadRequestException(preview.blockers[0]);
    }
    return this.aiJobs.enqueue(
      AiJobType.LEAD_RESEARCH,
      leadId,
      dto as Record<string, unknown>,
    );
  }

  @Post('clients/:clientId/admin-pack/generate')
  @RequirePermissions(Permission.LEADS_RUN_AI)
  generateAdminPack(
    @Param('clientId') clientId: string,
    @Body() dto: GenerateAdminPackDto,
  ) {
    return this.aiJobs.enqueue(
      AiJobType.CLIENT_ADMIN_PACK,
      clientId,
      dto as Record<string, unknown>,
    );
  }

  @Get('leads/:leadId/research/context')
  @RequirePermissions(Permission.LEADS_READ)
  previewLeadResearchContext(
    @Param('leadId') leadId: string,
    @Query() query: PreviewResearchContextDto,
  ) {
    return this.workflow.previewLeadResearchContext(leadId, query);
  }

  @Post('leads/:leadId/research/approve')
  @RequirePermissions(Permission.LEADS_APPROVE)
  async approveResearch(
    @Req() req: AuthRequest,
    @Param('leadId') leadId: string,
  ) {
    const brief = await this.workflow.approveResearch(leadId);
    await this.orchestrator.onArtifactApproved({
      actorId: req.user.userId,
      leadId,
      researchBriefId: brief.id,
    });
    return brief;
  }

  @Post('leads/:leadId/intake/structure')
  @RequirePermissions(Permission.LEADS_WRITE)
  structureLeadIntake(
    @Param('leadId') leadId: string,
    @Body() body?: { apply?: boolean },
  ) {
    return this.workflow.structureLeadIntake(leadId, body?.apply !== false);
  }

  @Post('clients/:clientId/work-plan/generate')
  @RequirePermissions(Permission.LEADS_RUN_AI)
  generateWorkPlan(
    @Param('clientId') clientId: string,
    @Body() dto: GenerateWorkPlanDto,
  ) {
    return this.aiJobs.enqueue(
      AiJobType.CLIENT_WORK_PLAN,
      clientId,
      dto as Record<string, unknown>,
    );
  }

  @Post('leads/:leadId/meetings')
  @RequirePermissions(Permission.LEADS_WRITE)
  scheduleMeeting(
    @Param('leadId') leadId: string,
    @Body() dto: CreateMeetingDto,
  ) {
    return this.workflow.scheduleMeeting(leadId, dto);
  }

  @Patch('meetings/:id')
  @RequirePermissions(Permission.LEADS_WRITE)
  updateMeeting(@Param('id') id: string, @Body() dto: UpdateMeetingDto) {
    return this.workflow.updateMeeting(id, dto);
  }

  @Post('meetings/:id/complete')
  @RequirePermissions(Permission.LEADS_WRITE)
  async completeMeeting(
    @Param('id') id: string,
    @Body() dto: CompleteMeetingDto,
  ) {
    const meeting = await this.workflow.completeMeeting(id, dto.transcript);
    await this.orchestrator.onMeetingCompleted(id);
    return meeting;
  }

  @Post('meetings/:id/analysis/generate')
  @RequirePermissions(Permission.LEADS_RUN_AI)
  generateAnalysis(@Param('id') id: string) {
    return this.aiJobs.enqueue(AiJobType.MEETING_ANALYSIS, id);
  }

  @Post('leads/:leadId/follow-up-questions/generate')
  @RequirePermissions(Permission.LEADS_RUN_AI)
  generateLeadFollowUp(
    @Param('leadId') leadId: string,
    @Body()
    dto: {
      meetingSummary?: string;
      meetingTitle?: string;
      additionalContext?: string;
    },
  ) {
    return this.aiJobs.enqueue(AiJobType.LEAD_FOLLOW_UP, leadId, dto);
  }

  @Post('clients/:clientId/follow-up-questions/generate')
  @RequirePermissions(Permission.LEADS_RUN_AI)
  generateClientFollowUp(
    @Param('clientId') clientId: string,
    @Body()
    dto: {
      meetingDocumentId?: string;
      meetingSummary?: string;
      meetingTitle?: string;
      additionalContext?: string;
    },
  ) {
    return this.aiJobs.enqueue(AiJobType.CLIENT_FOLLOW_UP, clientId, dto);
  }

  @Post('leads/:leadId/analysis/generate')
  @RequirePermissions(Permission.LEADS_RUN_AI)
  generateLeadAnalysis(
    @Param('leadId') leadId: string,
    @Body() dto: GenerateAnalysisDto,
  ) {
    return this.aiJobs.enqueue(
      AiJobType.LEAD_ANALYSIS,
      leadId,
      dto as Record<string, unknown>,
    );
  }

  @Post('clients/:clientId/analysis/generate')
  @RequirePermissions(Permission.LEADS_RUN_AI)
  generateClientAnalysis(
    @Param('clientId') clientId: string,
    @Body() dto: GenerateAnalysisDto,
  ) {
    return this.aiJobs.enqueue(
      AiJobType.CLIENT_ANALYSIS,
      clientId,
      dto as Record<string, unknown>,
    );
  }

  @Patch('analysis/:id')
  @RequirePermissions(Permission.DOCUMENTS_WRITE)
  updateAnalysis(
    @Param('id') id: string,
    @Body() dto: UpdateDiscoveryAnalysisDto,
  ) {
    return this.workflow.updateDiscoveryAnalysis(id, dto);
  }

  @Post('clients/:clientId/proposal/generate')
  @RequirePermissions(Permission.LEADS_RUN_AI)
  async generateProposal(
    @Param('clientId') clientId: string,
    @Body() dto: { scopeNotes?: string; additionalContext?: string },
  ) {
    const preview = await this.workflow.previewClientProposalContext(
      clientId,
      dto,
    );
    if (!preview.canGenerate) {
      throw new BadRequestException(preview.blockers[0]);
    }
    return this.aiJobs.enqueue(AiJobType.CLIENT_PROPOSAL, clientId, dto);
  }

  @Get('clients/:clientId/proposal/context')
  @RequirePermissions(Permission.CLIENTS_READ)
  previewClientProposalContext(
    @Param('clientId') clientId: string,
    @Query() query: PreviewProposalContextDto,
  ) {
    return this.workflow.previewClientProposalContext(clientId, query);
  }

  @Post('leads/:leadId/questionnaires/generate')
  @RequirePermissions(Permission.LEADS_RUN_AI)
  generateQuestionnaire(@Param('leadId') leadId: string) {
    return this.aiJobs.enqueue(AiJobType.LEAD_QUESTIONNAIRE, leadId);
  }

  @Patch('questionnaires/:id/approve')
  @RequirePermissions(Permission.LEADS_APPROVE)
  async approveQuestionnaire(
    @Req() req: AuthRequest,
    @Param('id') id: string,
  ) {
    const updated = await this.workflow.approveQuestionnaire(id);
    await this.orchestrator.onArtifactApproved({
      actorId: req.user.userId,
      leadId: updated.leadId,
      questionnaireId: updated.id,
    });
    return updated;
  }

  @Post('leads/:leadId/promote')
  @RequirePermissions(Permission.LEADS_APPROVE)
  async promoteLead(@Param('leadId') leadId: string) {
    const result = await this.workflow.promoteLead(leadId);
    await this.orchestrator.onLeadPromoted(leadId, result.client.id);
    await this.watches.ensureWatchForClient(result.client.id).catch(() => {});
    return result;
  }

  @Post('clients/:clientId/scoping-brief/generate')
  @RequirePermissions(Permission.LEADS_RUN_AI)
  generateScopingBrief(
    @Param('clientId') clientId: string,
    @Body() dto: GenerateScopingBriefDto,
  ) {
    return this.aiJobs.enqueue(
      AiJobType.CLIENT_SCOPING_BRIEF,
      clientId,
      dto as Record<string, unknown>,
    );
  }

  @Patch('leads/:leadId/research-brief')
  @RequirePermissions(Permission.LEADS_WRITE)
  updateResearchBrief(
    @Param('leadId') leadId: string,
    @Body() dto: UpdateResearchBriefDto,
  ) {
    return this.workflow.updateResearchBrief(leadId, dto);
  }

  @Patch('questionnaires/:id')
  @RequirePermissions(Permission.LEADS_WRITE)
  updateQuestionnaire(
    @Param('id') id: string,
    @Body() dto: UpdateQuestionnaireDto,
  ) {
    return this.workflow.updateQuestionnaire(id, dto);
  }

  @Patch('questionnaires/:id/send')
  @RequirePermissions(Permission.LEADS_APPROVE)
  async sendQuestionnaire(@Param('id') id: string) {
    const updated = await this.workflow.sendQuestionnaire(id);
    await this.orchestrator.onQuestionnaireSent(updated.leadId, updated.id);
    return updated;
  }
}
