import { Body, Controller, Get, Param, Patch, Post, Req } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Permission } from '../auth/permissions';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { CompanyWatchService } from './company-watch.service';
import { UpdateWatchScheduleDto } from './dto/update-watch-schedule.dto';
import { MorningBriefService } from './morning-brief.service';
import { ScanService } from './scan.service';

type AuthRequest = { user: { userId: string; role: UserRole } };

@Controller('intelligence')
export class IntelligenceController {
  constructor(
    private readonly morning: MorningBriefService,
    private readonly scans: ScanService,
    private readonly watches: CompanyWatchService,
  ) {}

  @Get('morning')
  @RequirePermissions(Permission.CLIENTS_READ)
  getMorning(@Req() req: AuthRequest) {
    return this.morning.getMorningBrief(req.user.userId);
  }

  @Get('clients')
  @RequirePermissions(Permission.CLIENTS_READ)
  listClients() {
    return this.watches.listClientsForIntelligence();
  }

  @Get('clients/:clientId/timeline')
  @RequirePermissions(Permission.CLIENTS_READ)
  clientTimeline(@Param('clientId') clientId: string) {
    return this.morning.getTimeline({ clientId });
  }

  @Get('leads/:leadId/timeline')
  @RequirePermissions(Permission.LEADS_READ)
  leadTimeline(@Param('leadId') leadId: string) {
    return this.morning.getTimeline({ leadId });
  }

  @Post('insights/:id/acknowledge')
  @RequirePermissions(Permission.TASKS_COMPLETE)
  acknowledge(@Req() req: AuthRequest, @Param('id') id: string) {
    return this.morning.acknowledge(id, req.user.userId);
  }

  @Post('insights/:id/dismiss')
  @RequirePermissions(Permission.TASKS_COMPLETE)
  dismiss(@Param('id') id: string) {
    return this.morning.dismiss(id);
  }

  @Post('insights/:id/act')
  @RequirePermissions(Permission.TASKS_COMPLETE)
  act(@Param('id') id: string) {
    return this.morning.act(id);
  }

  @Post('watches/:id/scan')
  @RequirePermissions(Permission.LEADS_RUN_AI)
  scanWatch(@Param('id') id: string) {
    return this.scans.scanWatch(id);
  }

  @Get('clients/:clientId/watch')
  @RequirePermissions(Permission.CLIENTS_READ)
  async getClientWatch(@Param('clientId') clientId: string) {
    const watch = await this.watches.findByClient(clientId);
    return watch ? this.watches.toStatus(watch) : null;
  }

  @Post('clients/:clientId/watch')
  @RequirePermissions(Permission.CLIENTS_WRITE)
  async enableClientWatch(@Param('clientId') clientId: string) {
    const watch = await this.watches.ensureWatchForClient(clientId);
    return this.watches.toStatus(watch);
  }

  @Post('leads/:leadId/watch')
  @RequirePermissions(Permission.LEADS_WRITE)
  async enableLeadWatch(@Param('leadId') leadId: string) {
    const watch = await this.watches.ensureWatchForLead(leadId);
    return this.watches.toStatus(watch);
  }

  @Post('clients/:clientId/scan')
  @RequirePermissions(Permission.LEADS_RUN_AI)
  scanClient(@Param('clientId') clientId: string) {
    return this.scans.scanClient(clientId);
  }

  @Post('leads/:leadId/scan')
  @RequirePermissions(Permission.LEADS_RUN_AI)
  scanLead(@Param('leadId') leadId: string) {
    return this.scans.scanLead(leadId);
  }

  @Post('watches/:id/enabled')
  @RequirePermissions(Permission.CLIENTS_WRITE)
  setEnabled(
    @Param('id') id: string,
    @Body() body: { enabled: boolean },
  ) {
    return this.watches.setEnabled(id, body.enabled);
  }

  @Patch('watches/:id/schedule')
  @RequirePermissions(Permission.CLIENTS_WRITE)
  updateSchedule(
    @Param('id') id: string,
    @Body() body: UpdateWatchScheduleDto,
  ) {
    return this.watches.updateSchedule(id, body);
  }
}
