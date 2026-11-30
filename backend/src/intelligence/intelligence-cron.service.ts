import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { AiJobType } from '@prisma/client';
import { AiJobsService } from '../ai-jobs/ai-jobs.service';
import { CompanyWatchService } from './company-watch.service';

@Injectable()
export class IntelligenceCronService {
  private readonly logger = new Logger(IntelligenceCronService.name);

  constructor(
    private readonly watches: CompanyWatchService,
    private readonly aiJobs: AiJobsService,
  ) {}

  /** Every 15 minutes — enqueue scans whose nextRunAt has passed. */
  @Cron('*/15 * * * *')
  async scheduledScans() {
    const due = await this.watches.listDueWatches();
    if (!due.length) return;
    this.logger.log(`Intelligence scheduler: ${due.length} watches due`);
    for (const w of due) {
      await this.aiJobs.enqueue(AiJobType.COMPANY_INTELLIGENCE_SCAN, w.id);
    }
  }
}
