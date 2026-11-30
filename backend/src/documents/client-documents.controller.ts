import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { DocumentSlot } from '@prisma/client';
import { Permission } from '../auth/permissions';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { WorkflowOrchestratorService } from '../orchestrator/workflow-orchestrator.service';
import { DocumentsService } from './documents.service';
import { DocumentExportService } from './document-export.service';
import { CreateDocumentDto } from './dto/create-document.dto';
import { ExportDocumentsDto } from './dto/export-documents.dto';

@Controller('clients/:clientId/documents')
export class ClientDocumentsController {
  constructor(
    private readonly documentsService: DocumentsService,
    private readonly exportService: DocumentExportService,
    private readonly orchestrator: WorkflowOrchestratorService,
  ) {}

  @Get()
  @RequirePermissions(Permission.DOCUMENTS_READ)
  findAll(
    @Param('clientId') clientId: string,
    @Query('slot') slot?: DocumentSlot,
  ) {
    return this.documentsService.findAllByClient(clientId, slot);
  }

  @Get('export')
  @RequirePermissions(Permission.DOCUMENTS_READ)
  async exportAll(
    @Param('clientId') clientId: string,
    @Query() query: ExportDocumentsDto,
  ) {
    const { buffer, filename, mimeType } =
      await this.exportService.exportClientDocuments(
        clientId,
        query.format,
        query.bundle ?? 'zip',
      );

    return new StreamableFile(buffer, {
      type: mimeType,
      disposition: `attachment; filename="${encodeURIComponent(filename)}"`,
    });
  }

  @Post()
  @RequirePermissions(Permission.DOCUMENTS_WRITE)
  async create(
    @Param('clientId') clientId: string,
    @Body() dto: CreateDocumentDto,
  ) {
    const doc = await this.documentsService.create(clientId, dto);
    if (dto.slot === DocumentSlot.MEETINGS && dto.contentMarkdown?.trim()) {
      await this.orchestrator.onClientMeetingsUpdated(clientId).catch(() => {});
    }
    return doc;
  }
}
