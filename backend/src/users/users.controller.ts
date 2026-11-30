import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { Permission } from '../auth/permissions';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UpdateUserRoleDto } from './dto/update-user-role.dto';
import { UsersService } from './users.service';

type AuthRequest = {
  user: { userId: string; role: UserRole };
};

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @RequirePermissions(Permission.USERS_READ)
  findAll() {
    return this.usersService.findAll();
  }

  @Get('assignable')
  @RequirePermissions(Permission.TASKS_ASSIGN)
  findAssignable(@Req() req: AuthRequest) {
    return this.usersService.findAssignable(req.user.role);
  }

  @Get(':id')
  @RequirePermissions(Permission.USERS_READ)
  findOne(@Param('id') id: string) {
    return this.usersService.findOne(id);
  }

  @Post()
  @RequirePermissions(Permission.USERS_CREATE)
  create(@Req() req: AuthRequest, @Body() dto: CreateUserDto) {
    return this.usersService.create(req.user.role, dto);
  }

  @Patch(':id')
  @RequirePermissions(Permission.USERS_UPDATE)
  update(
    @Req() req: AuthRequest,
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.usersService.update(req.user.userId, req.user.role, id, dto);
  }

  @Patch(':id/role')
  @RequirePermissions(Permission.USERS_MANAGE_ROLES)
  updateRole(
    @Req() req: AuthRequest,
    @Param('id') id: string,
    @Body() dto: UpdateUserRoleDto,
  ) {
    return this.usersService.updateRole(
      req.user.userId,
      req.user.role,
      id,
      dto,
    );
  }

  @Delete(':id')
  @RequirePermissions(Permission.USERS_DELETE)
  remove(@Req() req: AuthRequest, @Param('id') id: string) {
    return this.usersService.remove(req.user.userId, req.user.role, id);
  }
}
