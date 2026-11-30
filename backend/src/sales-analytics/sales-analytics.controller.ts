import { Body, Controller, Get, Post, Query, Req } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Permission } from '../auth/permissions';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { SalesAnalyticsService } from './sales-analytics.service';
import { UpsertSalesTargetDto } from './dto/upsert-sales-target.dto';

type AuthRequest = { user: { userId: string; role: UserRole } };

@Controller('sales')
export class SalesAnalyticsController {
  constructor(private readonly analytics: SalesAnalyticsService) {}

  @Get('summary')
  @RequirePermissions(Permission.SALES_READ)
  summary(
    @Req() req: AuthRequest,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.analytics.getSummary(req.user.userId, req.user.role, {
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
    });
  }

  @Get('forecast')
  @RequirePermissions(Permission.SALES_READ)
  forecast(@Req() req: AuthRequest, @Query('months') months?: string) {
    return this.analytics.getForecast(
      req.user.userId,
      req.user.role,
      months ? Number(months) : 6,
    );
  }

  @Get('performance')
  @RequirePermissions(Permission.SALES_READ)
  performance(
    @Req() req: AuthRequest,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.analytics.getRepPerformance(req.user.userId, req.user.role, {
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
    });
  }

  @Get('pipeline-by-stage')
  @RequirePermissions(Permission.SALES_READ)
  pipelineByStage(@Req() req: AuthRequest) {
    return this.analytics.getPipelineByStage(req.user.userId, req.user.role);
  }

  @Get('won-trend')
  @RequirePermissions(Permission.SALES_READ)
  wonTrend(@Req() req: AuthRequest, @Query('months') months?: string) {
    return this.analytics.getWonTrend(
      req.user.userId,
      req.user.role,
      months ? Number(months) : 12,
    );
  }
  @Post('targets')
  @RequirePermissions(Permission.SALES_MANAGE_TARGETS)
  upsertTarget(@Body() dto: UpsertSalesTargetDto) {
    return this.analytics.upsertTarget(dto);
  }

  @Get('lead-funnel')
  @RequirePermissions(Permission.LEADS_READ)
  leadFunnel() {
    return this.analytics.getLeadFunnel();
  }
}
