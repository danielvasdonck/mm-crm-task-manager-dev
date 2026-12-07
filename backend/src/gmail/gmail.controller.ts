import {
  Controller,
  Get,
  Param,
  Post,
  Query,
  Res,
  BadRequestException,
} from '@nestjs/common';
import type { Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { Permission } from '../auth/permissions';
import { Public } from '../auth/public.decorator';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { GmailService } from './gmail.service';
import { GmailSyncService } from './gmail-sync.service';

@Controller('gmail')
export class GmailController {
  constructor(
    private readonly gmailService: GmailService,
    private readonly syncService: GmailSyncService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Get('auth')
  auth(@Res() res: Response) {
    res.redirect(this.gmailService.getAuthUrl());
  }

  @Public()
  @Get('callback')
  async callback(@Query('code') code: string, @Res() res: Response) {
    if (!code) throw new BadRequestException('Missing OAuth code');

    const email = await this.gmailService.saveTokensFromCode(code);
    const frontend =
      this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:5173';
    res.redirect(
      `${frontend}/leads?gmail=connected&email=${encodeURIComponent(email ?? '')}`,
    );
  }

  @Get('status')
  @RequirePermissions(Permission.GMAIL_MANAGE)
  status() {
    return this.gmailService.getStatus();
  }

  @Post('sync')
  @RequirePermissions(Permission.GMAIL_MANAGE)
  sync() {
    return this.syncService.sync();
  }

  @Get('drive-preview/:fileId')
  @RequirePermissions(Permission.GMAIL_MANAGE)
  drivePreview(
    @Param('fileId') fileId: string,
    @Query('resourceKey') resourceKey?: string,
  ) {
    if (!/^[a-zA-Z0-9_-]{1,256}$/.test(fileId)) {
      throw new BadRequestException('Invalid Google Drive file ID');
    }
    if (resourceKey && !/^[a-zA-Z0-9_-]{1,256}$/.test(resourceKey)) {
      throw new BadRequestException('Invalid Google Drive resource key');
    }
    return this.gmailService.getDriveFilePreview(fileId, resourceKey);
  }
}
