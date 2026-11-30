import { Inject, Injectable, Logger, NotFoundException, forwardRef } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { AiJobStatus, AiJobType, Prisma } from '@prisma/client';
import { runWithAiUsageContext } from '../ai/ai-usage-context';
import { WorkflowOrchestratorService } from '../orchestrator/workflow-orchestrator.service';
import { PrismaService } from '../prisma/prisma.service';
import type { AiJobResponse } from './ai-job.types';
import { AiJobsProcessor } from './ai-jobs.processor';

@Injectable()
export class AiJobsService {
  private readonly logger = new Logger(AiJobsService.name);
  private readonly queue: string[] = [];
  private draining = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly processor: AiJobsProcessor,
    @Inject(forwardRef(() => WorkflowOrchestratorService))
    private readonly orchestrator: WorkflowOrchestratorService,
  ) {}

  async enqueue(
    type: AiJobType,
    entityId: string,
    payload?: Record<string, unknown>,
  ): Promise<AiJobResponse> {
    const job = await this.prisma.aiJob.create({
      data: {
        type,
        entityId,
        payload: payload as Prisma.InputJsonValue | undefined,
      },
    });
    this.schedule(job.id);
    return this.toResponse(job);
  }

  async findOne(id: string): Promise<AiJobResponse> {
    const job = await this.prisma.aiJob.findUnique({ where: { id } });
    if (!job) throw new NotFoundException(`AI job "${id}" not found`);
    return this.toResponse(job);
  }

  private schedule(jobId: string) {
    this.queue.push(jobId);
    void this.drain();
  }

  private async drain() {
    if (this.draining) return;
    this.draining = true;
    try {
      while (this.queue.length > 0) {
        const jobId = this.queue.shift()!;
        await this.processJob(jobId);
      }
    } finally {
      this.draining = false;
    }
  }

  private async processJob(jobId: string) {
    const claimed = await this.prisma.aiJob.updateMany({
      where: { id: jobId, status: AiJobStatus.QUEUED },
      data: { status: AiJobStatus.RUNNING, startedAt: new Date() },
    });
    if (claimed.count === 0) return;

    const job = await this.prisma.aiJob.findUnique({ where: { id: jobId } });
    if (!job) return;

    try {
      const result = await runWithAiUsageContext(
        {
          aiJobId: job.id,
          jobType: job.type,
          entityId: job.entityId,
        },
        () => this.processor.run(job),
      );
      await this.prisma.aiJob.update({
        where: { id: jobId },
        data: {
          status: AiJobStatus.COMPLETED,
          result: result as Prisma.InputJsonValue,
          completedAt: new Date(),
          error: null,
        },
      });
      const completed = await this.prisma.aiJob.findUnique({
        where: { id: jobId },
      });
      if (completed) {
        await this.orchestrator.onAiJobCompleted(completed);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`AI job ${jobId} failed: ${message}`);
      await this.prisma.aiJob.update({
        where: { id: jobId },
        data: {
          status: AiJobStatus.FAILED,
          error: message,
          completedAt: new Date(),
        },
      });
    }
  }

  /** Recover jobs stuck in RUNNING after a crash. */
  @Cron('*/2 * * * *')
  async recoverStuckJobs() {
    const cutoff = new Date(Date.now() - 15 * 60 * 1000);
    const stuck = await this.prisma.aiJob.findMany({
      where: {
        status: AiJobStatus.RUNNING,
        startedAt: { lt: cutoff },
      },
      select: { id: true },
    });
    for (const { id } of stuck) {
      await this.prisma.aiJob.update({
        where: { id },
        data: {
          status: AiJobStatus.FAILED,
          error: 'Job timed out — please try again',
          completedAt: new Date(),
        },
      });
    }
  }

  private toResponse(job: {
    id: string;
    type: AiJobType;
    status: AiJobStatus;
    entityId: string;
    result: unknown;
    error: string | null;
    createdAt: Date;
    startedAt: Date | null;
    completedAt: Date | null;
  }): AiJobResponse {
    return {
      id: job.id,
      type: job.type,
      status: job.status,
      entityId: job.entityId,
      result: job.result ?? null,
      error: job.error,
      createdAt: job.createdAt.toISOString(),
      startedAt: job.startedAt?.toISOString() ?? null,
      completedAt: job.completedAt?.toISOString() ?? null,
    };
  }
}
