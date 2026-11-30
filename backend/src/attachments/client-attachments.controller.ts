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

@Controller('clients/:clientId/attachments')
export class ClientAttachmentsController {
  constructor(private readonly attachments: AttachmentsService) {}

  @Get()
  @RequirePermissions(Permission.ATTACHMENTS_READ)
  list(
    @Param('clientId') clientId: string,
    @Query('slot') slot?: DocumentSlot,
  ) {
    return this.attachments.findByClient(clientId, slot);
  }

  @Post()
  @RequirePermissions(Permission.ATTACHMENTS_WRITE)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 10 * 1024 * 1024,
      },
    }),
  )
  upload(
    @Param('clientId') clientId: string,
    @UploadedFile() file: Express.Multer.File,
    @Query('slot') slot?: DocumentSlot,
  ) {
    return this.attachments.create(clientId, file, slot ?? DocumentSlot.SOURCE);
  }
}
