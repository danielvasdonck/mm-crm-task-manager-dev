import { Controller, Get, Param, Query } from '@nestjs/common';
import { Permission } from '../auth/permissions';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { PlaybookService } from './playbook.service';

@Controller()
export class PlaybookController {
  constructor(private readonly playbook: PlaybookService) {}

  @Get('leads/:leadId/playbook')
  @RequirePermissions(Permission.LEADS_READ)
  getLeadPlaybook(@Param('leadId') leadId: string) {
    return this.playbook.getLeadPlaybook(leadId);
  }

  @Get('clients/:clientId/playbook')
  @RequirePermissions(Permission.CLIENTS_READ)
  getClientPlaybook(@Param('clientId') clientId: string) {
    return this.playbook.getClientPlaybook(clientId);
  }

  @Get('playbook/queue')
  @RequirePermissions(Permission.LEADS_READ)
  getQueue(@Query('limit') limit?: string) {
    return this.playbook.getQueue(limit ? Number(limit) : 10);
  }
}
