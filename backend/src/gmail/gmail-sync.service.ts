import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GmailIngestService } from './gmail-ingest.service';
import { GmailService } from './gmail.service';

@Injectable()
export class GmailSyncService {
  private readonly logger = new Logger(GmailSyncService.name);

  constructor(
    private readonly gmailService: GmailService,
    private readonly ingestService: GmailIngestService,
    private readonly config: ConfigService,
  ) {}

  async sync() {
    const gmail = await this.gmailService.getAuthenticatedGmail();
    const query =
      this.config.get<string>('GMAIL_QUERY') ?? 'is:unread in:inbox';
    const max = Number(this.config.get<string>('GMAIL_SYNC_MAX') ?? 20);

    const list = await gmail.users.messages.list({
      userId: 'me',
      q: query,
      maxResults: max,
    });

    const messages = list.data.messages ?? [];
    let imported = 0;
    let skipped = 0;
    let skippedFiltered = 0;
    let skippedDuplicate = 0;

    for (const item of messages) {
      if (!item.id) continue;

      const full = await gmail.users.messages.get({
        userId: 'me',
        id: item.id,
        format: 'full',
      });

      const result = await this.ingestService.ingestMessage(full.data);
      if (result.skipped) {
        skipped++;
        if (result.reason === 'duplicate') skippedDuplicate++;
        else skippedFiltered++;
      } else {
        imported++;
      }
    }

    await this.gmailService.markSynced();

    return {
      scanned: messages.length,
      imported,
      skipped,
      skippedFiltered,
      skippedDuplicate,
      syncedAt: new Date().toISOString(),
    };
  }
}
