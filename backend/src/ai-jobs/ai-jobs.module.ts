import { Module, forwardRef } from '@nestjs/common';
import { WorkflowsModule } from '../workflows/workflows.module';
import { OrchestratorModule } from '../orchestrator/orchestrator.module';
import { IntelligenceModule } from '../intelligence/intelligence.module';
import { AiJobsController } from './ai-jobs.controller';
import { AiJobsProcessor } from './ai-jobs.processor';
import { AiJobsService } from './ai-jobs.service';

@Module({
  imports: [
    forwardRef(() => WorkflowsModule),
    forwardRef(() => OrchestratorModule),
    forwardRef(() => IntelligenceModule),
  ],
  controllers: [AiJobsController],
  providers: [AiJobsService, AiJobsProcessor],
  exports: [AiJobsService],
})
export class AiJobsModule {}
