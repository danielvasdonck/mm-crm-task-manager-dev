import { Module } from '@nestjs/common';
import { TimelineService } from './timeline.service';
import { TimelineController, ClientTimelineController } from './timeline.controller';

@Module({
  controllers: [TimelineController, ClientTimelineController],
  providers: [TimelineService],
  exports: [TimelineService],
})
export class TimelineModule {}
