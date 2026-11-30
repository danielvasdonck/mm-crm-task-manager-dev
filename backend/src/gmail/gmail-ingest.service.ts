import { ConflictException, Injectable, Logger } from '@nestjs/common';
import type { gmail_v1 } from 'googleapis';
import { LeadsService } from '../leads/leads.service';
import { parseMessageToLead } from './gmail-parse.util';

@Injectable()
export class GmailIngestService {
  private readonly logger = new Logger(GmailIngestService.name);

  constructor(private readonly leadsService: LeadsService) {}

  async ingestMessage(message: gmail_v1.Schema$Message) {
    const parsed = parseMessageToLead(message);
    if (!parsed) {
      return { skipped: true, reason: 'filtered' as const };
    }

    try {
      const lead = await this.leadsService.createFromGmail(parsed);
      return { skipped: false, lead };
    } catch (err) {
      if (err instanceof ConflictException) {
        return { skipped: true, reason: 'duplicate' as const };
      }
      throw err;
    }
  }
}
