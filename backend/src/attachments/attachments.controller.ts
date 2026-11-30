import {
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Body,
  StreamableFile,
} from '@nestjs/common';
import { createReadStream } from 'fs';
import { Permission } from '../auth/permissions';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { AttachmentsService } from './attachments.service';
import { UpdateAttachmentDto } from './dto/update-attachment.dto';

@Controller('attachments')
export class AttachmentsController {
  constructor(private readonly attachments: AttachmentsService) {}

  @Patch(':id')
  @RequirePermissions(Permission.ATTACHMENTS_WRITE)
  update(@Param('id') id: string, @Body() dto: UpdateAttachmentDto) {
    return this.attachments.updateIncludeInAi(id, dto.includeInAi);
  }

  @Delete(':id')
  @RequirePermissions(Permission.ATTACHMENTS_DELETE)
  remove(@Param('id') id: string) {
    return this.attachments.remove(id);
  }

  @Get(':id/download')
  @RequirePermissions(Permission.ATTACHMENTS_READ)
  async download(@Param('id') id: string) {
    const { attachment, absolutePath } =
      await this.attachments.getFileForDownload(id);
    return new StreamableFile(createReadStream(absolutePath), {
      type: attachment.mimeType,
      disposition: `attachment; filename="${encodeURIComponent(attachment.filename)}"`,
    });
  }
}
