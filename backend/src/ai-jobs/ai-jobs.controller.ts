import { Controller, Get, Param } from '@nestjs/common';
import { Permission } from '../auth/permissions';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { AiJobsService } from './ai-jobs.service';

@Controller('ai-jobs')
export class AiJobsController {
  constructor(private readonly aiJobs: AiJobsService) {}

  @Get(':id')
  @RequirePermissions(Permission.LEADS_READ)
  getJob(@Param('id') id: string) {
    return this.aiJobs.findOne(id);
  }
}
