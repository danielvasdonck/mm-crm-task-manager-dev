import { Module, forwardRef } from '@nestjs/common';
import { AssignedTasksModule } from '../assigned-tasks/assigned-tasks.module';
import { OrchestratorModule } from '../orchestrator/orchestrator.module';
import { TimelineModule } from '../timeline/timeline.module';
import { WorkflowsModule } from '../workflows/workflows.module';
import { ClientsService } from './clients.service';
import { ClientsController } from './clients.controller';

@Module({
  imports: [
    TimelineModule,
    WorkflowsModule,
    AssignedTasksModule,
    forwardRef(() => OrchestratorModule),
  ],
  providers: [ClientsService],
  controllers: [ClientsController],
  exports: [ClientsService],
})
export class ClientsModule {}
