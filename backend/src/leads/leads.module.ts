import { Module } from '@nestjs/common';
import { AssignedTasksModule } from '../assigned-tasks/assigned-tasks.module';
import { TimelineModule } from '../timeline/timeline.module';
import { LeadsService } from './leads.service';
import { LeadsController } from './leads.controller';
import { LeadPromotionService } from './lead-promotion.service';
import { DocumentsModule } from '../documents/documents.module';
import { AttachmentsModule } from '../attachments/attachments.module';
import { KnowledgeModule } from '../knowledge/knowledge.module';

@Module({
  imports: [
    TimelineModule,
    DocumentsModule,
    AttachmentsModule,
    AssignedTasksModule,
    KnowledgeModule,
  ],
  controllers: [LeadsController],
  providers: [LeadsService, LeadPromotionService],
  exports: [LeadsService, LeadPromotionService],
})
export class LeadsModule {}
