import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ClientEngagementStage } from '@prisma/client';
import { AiJobsService } from '../ai-jobs/ai-jobs.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OrchestratorCronService {
  private readonly logger = new Logger(OrchestratorCronService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly aiJobs: AiJobsService,
  ) {}

  /** Every Monday at 09:00 JST — queue weekly reporting drafts for active clients. */
  @Cron('0 9 * * 1', { timeZone: 'Asia/Tokyo' })
  async weeklyReporting() {
    const clients = await this.prisma.client.findMany({
      where: {
        automationEnabled: true,
        engagementStage: ClientEngagementStage.WON,
      },
      select: { id: true, name: true },
    });

    for (const client of clients) {
      const pending = await this.prisma.aiJob.findFirst({
        where: {
          entityId: client.id,
          type: 'CLIENT_REPORTING_SUMMARY',
          status: { in: ['QUEUED', 'RUNNING'] },
          createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
        },
      });
      if (pending) continue;

      this.logger.log(`Weekly reporting job for client ${client.name}`);
      await this.aiJobs.enqueue('CLIENT_REPORTING_SUMMARY', client.id, {
        teamNotes: 'Automated weekly reporting draft',
      });
    }
  }
}
