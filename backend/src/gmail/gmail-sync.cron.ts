import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { GmailSyncService } from './gmail-sync.service';
import { GmailService } from './gmail.service';

@Injectable()
export class GmailSyncCron {
  private readonly logger = new Logger(GmailSyncCron.name);

  constructor(
    private readonly syncService: GmailSyncService,
    private readonly gmailService: GmailService,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async handleCron() {
    const status = await this.gmailService.getStatus();
    if (!status.connected) return;

    const result = await this.syncService.sync();
    this.logger.log(
      `Gmail sync: imported ${result.imported}, skipped ${result.skipped}`,
    );
  }
}
