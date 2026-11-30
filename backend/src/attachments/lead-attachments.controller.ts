import {
  Controller,
  Get,
  Param,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { DocumentSlot } from '@prisma/client';
import { FileInterceptor } from '@nestjs/platform-express';
import { Permission } from '../auth/permissions';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { AttachmentsService } from './attachments.service';

@Controller('leads/:leadId/attachments')
export class LeadAttachmentsController {
  constructor(private readonly attachments: AttachmentsService) {}

  @Get()
  @RequirePermissions(Permission.ATTACHMENTS_READ)
  list(@Param('leadId') leadId: string, @Query('slot') slot?: DocumentSlot) {
    return this.attachments.findByLead(leadId, slot);
  }

  @Post()
  @RequirePermissions(Permission.ATTACHMENTS_WRITE)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  upload(
    @Param('leadId') leadId: string,
    @UploadedFile() file: Express.Multer.File,
    @Query('slot') slot?: DocumentSlot,
  ) {
    return this.attachments.createForLead(
      leadId,
      file,
      slot ?? DocumentSlot.SOURCE,
    );
  }
}
