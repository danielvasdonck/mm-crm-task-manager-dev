import { Module } from '@nestjs/common';
import { LeadMembersController } from './lead-members.controller';
import { LeadMembersService } from './lead-members.service';

@Module({
  controllers: [LeadMembersController],
  providers: [LeadMembersService],
  exports: [LeadMembersService],
})
export class LeadMembersModule {}
