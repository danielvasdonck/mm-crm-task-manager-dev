import { Module } from '@nestjs/common';
import { AI_PROVIDER } from './ai-provider.interface';
import { ClaudeProvider } from './providers/claude.provider';
import { AiService } from './ai.service';
import { ResearchAiWorkflow } from './workflows/research.workflow';
import { DiscoveryAnalysisAiWorkflow } from './workflows/discovery-analysis.workflow';
import { QuestionnaireAiWorkflow } from './workflows/questionnaire.workflow';
import { MeetingFollowupAiWorkflow } from './workflows/meeting-followup.workflow';
import { ProposalAiWorkflow } from './workflows/proposal.workflow';
import { ScopingBriefAiWorkflow } from './workflows/scoping-brief.workflow';
import { WorkPlanAiWorkflow } from './workflows/work-plan.workflow';
import { ReportingSummaryAiWorkflow } from './workflows/reporting-summary.workflow';
import { WebsiteFetchService } from './website-fetch.service';
import { AiUsageModule } from '../ai-usage/ai-usage.module';
import { AdminPackAiWorkflow } from './workflows/admin-pack.workflow';
import { IntakeStructuringAiWorkflow } from './workflows/intake-structuring.workflow';
import { WebSearchService } from './web-search.service';
import { LeadResearchEvidenceService } from './lead-research-evidence.service';
import { NewsEventClassifyWorkflow } from './workflows/news-event-classify.workflow';
import { OpportunityInsightWorkflow } from './workflows/opportunity-insight.workflow';

@Module({
  imports: [AiUsageModule],
  providers: [
    { provide: AI_PROVIDER, useClass: ClaudeProvider },
    AiService,
    WebsiteFetchService,
    ResearchAiWorkflow,
    DiscoveryAnalysisAiWorkflow,
    QuestionnaireAiWorkflow,
    MeetingFollowupAiWorkflow,
    ProposalAiWorkflow,
    ScopingBriefAiWorkflow,
    WorkPlanAiWorkflow,
    ReportingSummaryAiWorkflow,
    AdminPackAiWorkflow,
    IntakeStructuringAiWorkflow,
    WebSearchService,
    LeadResearchEvidenceService,
    NewsEventClassifyWorkflow,
    OpportunityInsightWorkflow,
  ],
  exports: [
    AiService,
    WebsiteFetchService,
    ResearchAiWorkflow,
    DiscoveryAnalysisAiWorkflow,
    QuestionnaireAiWorkflow,
    MeetingFollowupAiWorkflow,
    ProposalAiWorkflow,
    ScopingBriefAiWorkflow,
    WorkPlanAiWorkflow,
    ReportingSummaryAiWorkflow,
    AdminPackAiWorkflow,
    IntakeStructuringAiWorkflow,
    WebSearchService,
    LeadResearchEvidenceService,
    NewsEventClassifyWorkflow,
    OpportunityInsightWorkflow,
  ],
})
export class AiModule {}
