import { Module } from '@nestjs/common';
import { LeadsModule } from '../leads/leads.module';
import { GmailController } from './gmail.controller';
import { GmailService } from './gmail.service';
import { GmailIngestService } from './gmail-ingest.service';
import { GmailSyncService } from './gmail-sync.service';
import { GmailSyncCron } from './gmail-sync.cron';

@Module({
  imports: [LeadsModule],
  controllers: [GmailController],
  providers: [
    GmailService,
    GmailIngestService,
    GmailSyncService,
    GmailSyncCron,
  ],
})
export class GmailModule {}