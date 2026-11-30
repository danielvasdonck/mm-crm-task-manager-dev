import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { Permission } from '../auth/permissions';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { AssignedTasksService } from '../assigned-tasks/assigned-tasks.service';
import { ClientsService } from './clients.service';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';

@Controller('clients')
export class ClientsController {
  constructor(
    private readonly clientsService: ClientsService,
    private readonly tasksService: AssignedTasksService,
  ) {}

  @Get()
  @RequirePermissions(Permission.CLIENTS_READ)
  findAll() {
    return this.clientsService.findAll();
  }

  @Get(':id/tasks')
  @RequirePermissions(Permission.TASKS_READ)
  findTasks(@Param('id') id: string) {
    return this.tasksService.findByClient(id);
  }

  @Get(':id')
  @RequirePermissions(Permission.CLIENTS_READ)
  findOne(@Param('id') id: string) {
    return this.clientsService.findOne(id);
  }

  @Post()
  @RequirePermissions(Permission.CLIENTS_WRITE)
  create(@Body() dto: CreateClientDto) {
    return this.clientsService.create(dto);
  }

  @Patch(':id')
  @RequirePermissions(Permission.CLIENTS_WRITE)
  update(@Param('id') id: string, @Body() dto: UpdateClientDto) {
    return this.clientsService.update(id, dto);
  }

  @Delete(':id')
  @RequirePermissions(Permission.CLIENTS_DELETE)
  remove(@Param('id') id: string) {
    return this.clientsService.remove(id);
  }
}
