import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Permission } from '../auth/permissions';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { AddLeadMemberDto } from './dto/add-lead-member.dto';
import { LeadMembersService } from './lead-members.service';

type AuthRequest = { user: { userId: string; role: UserRole } };

@Controller('leads/:leadId/members')
export class LeadMembersController {
  constructor(private readonly service: LeadMembersService) {}

  @Get()
  @RequirePermissions(Permission.LEADS_READ)
  findAll(@Param('leadId') leadId: string) {
    return this.service.findByLead(leadId);
  }

  @Post()
  @RequirePermissions(Permission.TASKS_ASSIGN)
  add(
    @Req() req: AuthRequest,
    @Param('leadId') leadId: string,
    @Body() dto: AddLeadMemberDto,
  ) {
    return this.service.add(req.user.role, leadId, dto);
  }

  @Delete(':userId')
  @RequirePermissions(Permission.TASKS_MANAGE)
  remove(
    @Req() req: AuthRequest,
    @Param('leadId') leadId: string,
    @Param('userId') userId: string,
  ) {
    return this.service.remove(req.user.role, leadId, userId);
  }
}
