import { Module, forwardRef } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { AiJobsModule } from '../ai-jobs/ai-jobs.module';
import { OrchestratorModule } from '../orchestrator/orchestrator.module';
import { DocumentsModule } from '../documents/documents.module';
import { AttachmentsModule } from '../attachments/attachments.module';
import { LeadsModule } from '../leads/leads.module';
import { TimelineModule } from '../timeline/timeline.module';
import { IntelligenceModule } from '../intelligence/intelligence.module';
import { DiscoveryWorkflowService } from './discovery.workflow';
import { DiscoveryWorkflowController } from './discovery-workflow.controller';
import { AiContextPreviewService } from './ai-context-preview.service';
import { KnowledgeModule } from '../knowledge/knowledge.module';
@Module({
  imports: [
    AiModule,
    TimelineModule,
    LeadsModule,
    forwardRef(() => DocumentsModule),
    AttachmentsModule,
    forwardRef(() => AiJobsModule),
    forwardRef(() => OrchestratorModule),
    forwardRef(() => IntelligenceModule),
    KnowledgeModule,
  ],
  controllers: [DiscoveryWorkflowController],
  providers: [DiscoveryWorkflowService, AiContextPreviewService],
  exports: [DiscoveryWorkflowService, AiContextPreviewService],
})
export class WorkflowsModule {}
