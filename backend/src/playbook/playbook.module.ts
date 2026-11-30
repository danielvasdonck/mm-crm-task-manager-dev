import { Module, forwardRef } from '@nestjs/common';
import { WorkflowsModule } from '../workflows/workflows.module';
import { PlaybookController } from './playbook.controller';
import { PlaybookService } from './playbook.service';

@Module({
  imports: [forwardRef(() => WorkflowsModule)],
  controllers: [PlaybookController],
  providers: [PlaybookService],
  exports: [PlaybookService],
})
export class PlaybookModule {}