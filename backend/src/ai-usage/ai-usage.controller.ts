import { Controller, Get } from '@nestjs/common';
import { Permission } from '../auth/permissions';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { AiUsageService } from './ai-usage.service';

@Controller('ai-usage')
export class AiUsageController {
  constructor(private readonly aiUsage: AiUsageService) {}

  @Get('summary')
  @RequirePermissions(Permission.AI_USAGE_READ)
  getSummary() {
    return this.aiUsage.getSummary();
  }
}
