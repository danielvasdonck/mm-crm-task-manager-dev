import { Inject, Injectable, forwardRef } from '@nestjs/common';
import { AiJob, AiJobType } from '@prisma/client';
import { ScanService } from '../intelligence/scan.service';
import { DiscoveryWorkflowService } from '../workflows/discovery.workflow';

@Injectable()
export class AiJobsProcessor {
  constructor(
    @Inject(forwardRef(() => DiscoveryWorkflowService))
    private readonly workflow: DiscoveryWorkflowService,
    @Inject(forwardRef(() => ScanService))
    private readonly scanService: ScanService,
  ) {}

  async run(job: AiJob): Promise<unknown> {
    const payload = (job.payload ?? {}) as Record<string, unknown>;

    switch (job.type) {
      case AiJobType.LEAD_RESEARCH:
        return this.workflow.generateResearch(job.entityId, {
          additionalContext: payload.additionalContext as string | undefined,
        });

      case AiJobType.LEAD_FOLLOW_UP:
        return this.workflow.generateFollowUpQuestionsForLead(job.entityId, {
          meetingSummary: payload.meetingSummary as string | undefined,
          meetingTitle: payload.meetingTitle as string | undefined,
          additionalContext: payload.additionalContext as string | undefined,
        });

      case AiJobType.LEAD_ANALYSIS:
        return this.workflow.generateAnalysisForLead(job.entityId, {
          meetingSummary: payload.meetingSummary as string | undefined,
          meetingTitle: payload.meetingTitle as string | undefined,
          additionalContext: payload.additionalContext as string | undefined,
        });

      case AiJobType.LEAD_QUESTIONNAIRE:
        return this.workflow.generateQuestionnaire(job.entityId);

      case AiJobType.CLIENT_FOLLOW_UP:
        return this.workflow.generateFollowUpQuestionsForClient(job.entityId, {
          meetingDocumentId: payload.meetingDocumentId as string | undefined,
          meetingSummary: payload.meetingSummary as string | undefined,
          meetingTitle: payload.meetingTitle as string | undefined,
          additionalContext: payload.additionalContext as string | undefined,
        });

      case AiJobType.CLIENT_ANALYSIS:
        return this.workflow.generateAnalysisForClient(job.entityId, {
          meetingDocumentId: payload.meetingDocumentId as string | undefined,
          meetingSummary: payload.meetingSummary as string | undefined,
          meetingTitle: payload.meetingTitle as string | undefined,
          additionalContext: payload.additionalContext as string | undefined,
        });

      case AiJobType.CLIENT_SCOPING_BRIEF:
        return this.workflow.generateScopingBriefForClient(job.entityId, {
          teamNotes: payload.teamNotes as string | undefined,
          additionalContext: payload.additionalContext as string | undefined,
        });

      case AiJobType.CLIENT_PROPOSAL:
        return this.workflow.generateProposalForClient(job.entityId, {
          scopeNotes: payload.scopeNotes as string | undefined,
          additionalContext: payload.additionalContext as string | undefined,
        });

      case AiJobType.CLIENT_WORK_PLAN:
        return this.workflow.generateWorkPlanForClient(job.entityId, {
          teamNotes: payload.teamNotes as string | undefined,
          additionalContext: payload.additionalContext as string | undefined,
        });

      case AiJobType.CLIENT_REPORTING_SUMMARY:
        return this.workflow.generateReportingSummaryForClient(job.entityId, {
          teamNotes: payload.teamNotes as string | undefined,
          additionalContext: payload.additionalContext as string | undefined,
        });

      case AiJobType.CLIENT_ADMIN_PACK:
        return this.workflow.generateAdminPackForClient(job.entityId, {
          teamNotes: payload.teamNotes as string | undefined,
          additionalContext: payload.additionalContext as string | undefined,
        });

      case AiJobType.MEETING_ANALYSIS:
        return this.workflow.generateAnalysis(job.entityId);

      case AiJobType.COMPANY_INTELLIGENCE_SCAN:
        return this.scanService.scanWatch(job.entityId);

      default:
        throw new Error(`Unknown AI job type: ${job.type as string}`);
    }
  }
}
