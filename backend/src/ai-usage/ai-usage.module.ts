import { Module } from '@nestjs/common';
import { AiUsageController } from './ai-usage.controller';
import { AiUsageService } from './ai-usage.service';
import { AnthropicAdminService } from './anthropic-admin.service';

@Module({
  controllers: [AiUsageController],
  providers: [AiUsageService, AnthropicAdminService],
  exports: [AiUsageService],
})
export class AiUsageModule {}
