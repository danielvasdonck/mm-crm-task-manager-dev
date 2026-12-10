import { Body, Controller, Get, Put, Req } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Permission } from '../auth/permissions';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { ReplaceTaskBoardDto } from './dto/replace-task-board.dto';
import { TaskBoardService } from './task-board.service';

type AuthRequest = {
  user: { userId: string; role: UserRole };
};

@Controller('task-board')
export class TaskBoardController {
  constructor(private readonly taskBoardService: TaskBoardService) {}

  @Get()
  @RequirePermissions(Permission.TASKS_READ)
  getBoard(@Req() req: AuthRequest) {
    return this.taskBoardService.getBoard(req.user.userId, req.user.role);
  }

  @Get('assignable-users')
  @RequirePermissions(Permission.TASKS_READ)
  getAssignableActivityUsers(@Req() req: AuthRequest) {
    return this.taskBoardService.getAssignableActivityUsers(
      req.user.userId,
      req.user.role,
    );
  }

  @Put()
  @RequirePermissions(Permission.TASKS_READ)
  replaceBoard(@Req() req: AuthRequest, @Body() dto: ReplaceTaskBoardDto) {
    return this.taskBoardService.replaceBoard(
      req.user.userId,
      req.user.role,
      dto,
    );
  }
}
