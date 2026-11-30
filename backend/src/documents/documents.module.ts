import { Module, forwardRef } from '@nestjs/common';
import { DocumentsService } from './documents.service';
import { DocumentExportService } from './document-export.service';
import { ClientDocumentsController } from './client-documents.controller';
import { DocumentsController } from './documents.controller';
import { TimelineModule } from '../timeline/timeline.module';
import { OrchestratorModule } from '../orchestrator/orchestrator.module';
import { KnowledgeModule } from '../knowledge/knowledge.module';

@Module({
  imports: [
    TimelineModule,
    forwardRef(() => OrchestratorModule),
    KnowledgeModule,
  ],
  providers: [DocumentsService, DocumentExportService],
  controllers: [ClientDocumentsController, DocumentsController],
  exports: [DocumentsService, DocumentExportService],
})
export class DocumentsModule {}
