import { Module } from '@nestjs/common';
import { TimelineModule } from '../timeline/timeline.module';
import { AttachmentsService } from './attachments.service';
import { TextExtractionService } from './text-extraction.service';
import { OpenDataLoaderConversionService } from './opendataloader-conversion.service';
import { MarkitdownConversionService } from './markitdown-conversion.service';
import { ClientAttachmentsController } from './client-attachments.controller';
import { AttachmentsController } from './attachments.controller';
import { LeadAttachmentsController } from './lead-attachments.controller';
import { KnowledgeModule } from '../knowledge/knowledge.module';

@Module({
  imports: [TimelineModule, KnowledgeModule],
  providers: [
    AttachmentsService,
    OpenDataLoaderConversionService,
    MarkitdownConversionService,
    TextExtractionService,
  ],
  controllers: [
    ClientAttachmentsController,
    AttachmentsController,
    LeadAttachmentsController,
  ],
  exports: [AttachmentsService],
})
export class AttachmentsModule {}
