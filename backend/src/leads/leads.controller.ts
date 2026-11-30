import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Permission } from '../auth/permissions';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { AssignedTasksService } from '../assigned-tasks/assigned-tasks.service';
import { LeadsService } from './leads.service';
import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { ListLeadsDto } from './dto/list-leads.dto';

@Controller('leads')
export class LeadsController {
  constructor(
    private readonly leadsService: LeadsService,
    private readonly tasksService: AssignedTasksService,
  ) {}

  @Get()
  @RequirePermissions(Permission.LEADS_READ)
  findAll(@Query() query: ListLeadsDto) {
    return this.leadsService.findAll(query);
  }

  @Get('duplicates')
  @RequirePermissions(Permission.LEADS_READ)
  findDuplicates(
    @Query('email') email: string,
    @Query('excludeId') excludeId?: string,
  ) {
    return this.leadsService.findPossibleDuplicates(email, excludeId);
  }

  @Get(':id/tasks')
  @RequirePermissions(Permission.TASKS_READ)
  findTasks(@Param('id') id: string) {
    return this.tasksService.findByLead(id);
  }

  @Get(':id')
  @RequirePermissions(Permission.LEADS_READ)
  findOne(@Param('id') id: string) {
    return this.leadsService.findOne(id);
  }

  @Post()
  @RequirePermissions(Permission.LEADS_WRITE)
  create(@Body() dto: CreateLeadDto) {
    return this.leadsService.create(dto);
  }

  @Patch(':id')
  @RequirePermissions(Permission.LEADS_WRITE)
  update(@Param('id') id: string, @Body() dto: UpdateLeadDto) {
    return this.leadsService.update(id, dto);
  }

  @Delete(':id')
  @RequirePermissions(Permission.LEADS_DELETE)
  remove(@Param('id') id: string) {
    return this.leadsService.remove(id);
  }
}
