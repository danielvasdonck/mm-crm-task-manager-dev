import { Module } from '@nestjs/common';
import { TaskBoardController } from './task-board.controller';
import { TaskBoardService } from './task-board.service';

@Module({
  controllers: [TaskBoardController],
  providers: [TaskBoardService],
})
export class TaskBoardModule {}
