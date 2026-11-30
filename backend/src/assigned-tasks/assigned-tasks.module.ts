import { Module } from '@nestjs/common';
import { AssignedTasksController } from './assigned-tasks.controller';
import { AssignedTasksService } from './assigned-tasks.service';

@Module({
  controllers: [AssignedTasksController],
  providers: [AssignedTasksService],
  exports: [AssignedTasksService],
})
export class AssignedTasksModule {}
