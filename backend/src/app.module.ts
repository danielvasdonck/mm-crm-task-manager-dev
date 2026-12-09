import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { PrismaModule } from './prisma/prisma.module';
import { ClientsModule } from './clients/clients.module';
import { ContactsModule } from './contacts/contacts.module';
import { DealsModule } from './deals/deals.module';
import { LeadsModule } from './leads/leads.module';
import { TimelineModule } from './timeline/timeline.module';
import { WorkflowsModule } from './workflows/workflows.module';
import { GmailModule } from './gmail/gmail.module';
import { DocumentsModule } from './documents/documents.module';
import { AttachmentsModule } from './attachments/attachments.module';
import { AuthModule } from './auth/auth.module';
import { AiJobsModule } from './ai-jobs/ai-jobs.module';
import { AiUsageModule } from './ai-usage/ai-usage.module';
import { HealthController } from './health.controller';
import { PlaybookModule } from './playbook/playbook.module';
import { SearchModule } from './search/search.module';
import { PermissionsGuard } from './auth/permissions.guard';
import { UsersModule } from './users/users.module';
import { AssignedTasksModule } from './assigned-tasks/assigned-tasks.module';
import { LeadMembersModule } from './lead-members/lead-members.module';
import { SalesAnalyticsModule } from './sales-analytics/sales-analytics.module';
import { OrchestratorModule } from './orchestrator/orchestrator.module';
import { IntelligenceModule } from './intelligence/intelligence.module';
import { KnowledgeModule } from './knowledge/knowledge.module';
import { TaskBoardModule } from './task-board/task-board.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    PrismaModule,
    ClientsModule,
    ContactsModule,
    DealsModule,
    LeadsModule,
    TimelineModule,
    WorkflowsModule,
    GmailModule,
    DocumentsModule,
    AttachmentsModule,
    AuthModule,
    AiJobsModule,
    AiUsageModule,
    PlaybookModule,
    KnowledgeModule,
    TaskBoardModule,
    SearchModule,
    UsersModule,
    AssignedTasksModule,
    LeadMembersModule,
    SalesAnalyticsModule,
    OrchestratorModule,
    IntelligenceModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
