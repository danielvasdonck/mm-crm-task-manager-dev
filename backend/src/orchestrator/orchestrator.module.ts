import { Module, forwardRef } from '@nestjs/common';
import { AiJobsModule } from '../ai-jobs/ai-jobs.module';
import { AssignedTasksModule } from '../assigned-tasks/assigned-tasks.module';
import { PlaybookModule } from '../playbook/playbook.module';
import { WorkflowsModule } from '../workflows/workflows.module';
import { OrchestratorController } from './orchestrator.controller';
import { OrchestratorCronService } from './orchestrator-cron.service';
import { ReviewQueueService } from './review-queue.service';
import { WorkflowOrchestratorService } from './workflow-orchestrator.service';

@Module({
  imports: [
    forwardRef(() => PlaybookModule),
    AssignedTasksModule,
    forwardRef(() => AiJobsModule),
    forwardRef(() => WorkflowsModule),
  ],
  controllers: [OrchestratorController],
  providers: [
    WorkflowOrchestratorService,
    ReviewQueueService,
    OrchestratorCronService,
  ],
  exports: [WorkflowOrchestratorService],
})
export class OrchestratorModule {}
