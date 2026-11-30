import { Controller, Get, Param } from '@nestjs/common';
import { Permission } from '../auth/permissions';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { TimelineService } from './timeline.service';

@Controller('timeline')
export class TimelineController {
  constructor(private readonly timelineService: TimelineService) {}

  @Get(':leadId/activities')
  @RequirePermissions(Permission.LEADS_READ)
  findByLead(@Param('leadId') leadId: string) {
    return this.timelineService.findByLead(leadId);
  }
}

@Controller('clients')
export class ClientTimelineController {
  constructor(private readonly timelineService: TimelineService) {}

  @Get(':clientId/activities')
  @RequirePermissions(Permission.CLIENTS_READ)
  findByClient(@Param('clientId') clientId: string) {
    return this.timelineService.findByClient(clientId);
  }
}
