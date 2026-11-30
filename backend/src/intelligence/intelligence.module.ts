import { Module, forwardRef } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { AiJobsModule } from '../ai-jobs/ai-jobs.module';
import { AssignedTasksModule } from '../assigned-tasks/assigned-tasks.module';
import { TimelineModule } from '../timeline/timeline.module';
import { CompanyWatchService } from './company-watch.service';
import { NewsDetector } from './detectors/news.detector';
import { WebsiteDetector } from './detectors/website.detector';
import { InsightEngineService } from './insight-engine.service';
import { IntelligenceController } from './intelligence.controller';
import { IntelligenceCronService } from './intelligence-cron.service';
import { MorningBriefService } from './morning-brief.service';
import { ScanService } from './scan.service';
import { KnowledgeModule } from 'src/knowledge/knowledge.module';

@Module({
  imports: [
    AiModule,
    TimelineModule,
    AssignedTasksModule,
    forwardRef(() => AiJobsModule),
    KnowledgeModule,
  ],
  controllers: [IntelligenceController],
  providers: [
    CompanyWatchService,
    WebsiteDetector,
    NewsDetector,
    InsightEngineService,
    ScanService,
    MorningBriefService,
    IntelligenceCronService,
  ],
  exports: [ScanService, CompanyWatchService],
})
export class IntelligenceModule {}
