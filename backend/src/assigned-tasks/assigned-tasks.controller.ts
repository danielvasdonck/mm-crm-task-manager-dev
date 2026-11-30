import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { AssignedTaskStatus, UserRole } from '@prisma/client';
import { Permission } from '../auth/permissions';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { AssignedTasksService } from './assigned-tasks.service';
import { CreateAssignedTaskDto } from './dto/create-assigned-task.dto';
import { UpdateAssignedTaskDto } from './dto/update-assigned-task.dto';

type AuthRequest = {
  user: { userId: string; role: UserRole };
};

@Controller('tasks')
export class AssignedTasksController {
  constructor(private readonly tasksService: AssignedTasksService) {}

  @Get('workload')
  @RequirePermissions(Permission.TASKS_READ_TEAM)
  getWorkload() {
    return this.tasksService.getWorkload();
  }

  @Get('me')
  @RequirePermissions(Permission.TASKS_READ)
  findMine(
    @Req() req: AuthRequest,
    @Query('status') status?: AssignedTaskStatus,
  ) {
    return this.tasksService.findMyTasks(req.user.userId, status);
  }

  @Get('team')
  @RequirePermissions(Permission.TASKS_READ_TEAM)
  findTeam(@Query('status') status?: AssignedTaskStatus) {
    return this.tasksService.findTeamTasks(status);
  }

  @Post()
  @RequirePermissions(Permission.TASKS_ASSIGN)
  create(@Req() req: AuthRequest, @Body() dto: CreateAssignedTaskDto) {
    return this.tasksService.create(req.user.userId, req.user.role, dto);
  }

  @Patch(':id/complete')
  @RequirePermissions(Permission.TASKS_COMPLETE)
  complete(@Req() req: AuthRequest, @Param('id') id: string) {
    return this.tasksService.complete(req.user.userId, req.user.role, id);
  }

  @Patch(':id')
  @RequirePermissions(Permission.TASKS_COMPLETE)
  update(
    @Req() req: AuthRequest,
    @Param('id') id: string,
    @Body() dto: UpdateAssignedTaskDto,
  ) {
    return this.tasksService.update(req.user.userId, req.user.role, id, dto);
  }

  @Delete(':id')
  @RequirePermissions(Permission.TASKS_MANAGE)
  remove(@Req() req: AuthRequest, @Param('id') id: string) {
    return this.tasksService.remove(req.user.userId, req.user.role, id);
  }
}
