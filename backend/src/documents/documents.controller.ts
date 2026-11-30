import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { DocumentSlot } from '@prisma/client';
import { Permission } from '../auth/permissions';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { WorkflowOrchestratorService } from '../orchestrator/workflow-orchestrator.service';
import { DocumentsService } from './documents.service';
import { DocumentExportService } from './document-export.service';
import { UpdateDocumentDto } from './dto/update-document.dto';

@Controller('documents')
export class DocumentsController {
  constructor(
    private readonly documentsService: DocumentsService,
    private readonly exportService: DocumentExportService,
    private readonly orchestrator: WorkflowOrchestratorService,
  ) {}

  @Patch(':id')
  @RequirePermissions(Permission.DOCUMENTS_WRITE)
  async update(@Param('id') id: string, @Body() dto: UpdateDocumentDto) {
    const doc = await this.documentsService.update(id, dto);
    const slot = dto.slot ?? doc.slot;
    const content = dto.contentMarkdown ?? doc.contentMarkdown;
    if (slot === DocumentSlot.MEETINGS && content?.trim()) {
      await this.orchestrator
        .onClientMeetingsUpdated(doc.clientId)
        .catch(() => {});
    }
    return doc;
  }

  @Get(':id/export')
  @RequirePermissions(Permission.DOCUMENTS_READ)
  async exportOne(
    @Param('id') id: string,
    @Query('format') format: 'pdf' | 'docx',
  ) {
    const { buffer, filename, mimeType } =
      await this.exportService.exportSingleDocument(id, format);

    return new StreamableFile(buffer, {
      type: mimeType,
      disposition: `attachment; filename="${encodeURIComponent(filename)}"`,
    });
  }

  @Delete(':id')
  @RequirePermissions(Permission.DOCUMENTS_DELETE)
  remove(@Param('id') id: string) {
    return this.documentsService.remove(id);
  }
}
