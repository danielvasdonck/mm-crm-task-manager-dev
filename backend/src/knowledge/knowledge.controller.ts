import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Permission } from '../auth/permissions';
import { RequirePermissions } from '../auth/require-permissions.decorator';
import { KnowledgeChatService } from './knowledge-chat.service';
import { KnowledgeIndexService } from './knowledge-index.service';

type AuthRequest = { user: { userId: string; role: UserRole } };

@Controller('clients/:clientId/knowledge')
export class KnowledgeController {
  constructor(
    private readonly index: KnowledgeIndexService,
    private readonly chat: KnowledgeChatService,
  ) {}

  @Post('reindex')
  @RequirePermissions(Permission.LEADS_RUN_AI)
  reindex(@Param('clientId') clientId: string) {
    return this.index.reindexClient(clientId);
  }

  @Get('status')
  @RequirePermissions(Permission.CLIENTS_READ)
  status(@Param('clientId') clientId: string) {
    return this.index.getStatus(clientId);
  }

  /** @deprecated prefer threads/:id/messages — kept for one-off probes */
  @Post('chat')
  @RequirePermissions(Permission.CLIENTS_READ)
  chatEndpoint(
    @Param('clientId') clientId: string,
    @Body()
    body: {
      message: string;
      history?: { role: 'user' | 'assistant'; content: string }[];
    },
  ) {
    return this.chat.chat(clientId, body.message, body.history);
  }

  @Get('threads')
  @RequirePermissions(Permission.CLIENTS_READ)
  listThreads(@Param('clientId') clientId: string, @Req() req: AuthRequest) {
    return this.chat.listThreads(clientId, req.user.userId);
  }

  @Post('threads')
  @RequirePermissions(Permission.CLIENTS_READ)
  createThread(@Param('clientId') clientId: string, @Req() req: AuthRequest) {
    return this.chat.createThread(clientId, req.user.userId);
  }

  @Get('threads/:threadId')
  @RequirePermissions(Permission.CLIENTS_READ)
  getThread(
    @Param('clientId') clientId: string,
    @Param('threadId') threadId: string,
    @Req() req: AuthRequest,
  ) {
    return this.chat.getThread(clientId, req.user.userId, threadId);
  }

  @Delete('threads/:threadId')
  @RequirePermissions(Permission.CLIENTS_READ)
  deleteThread(
    @Param('clientId') clientId: string,
    @Param('threadId') threadId: string,
    @Req() req: AuthRequest,
  ) {
    return this.chat.deleteThread(clientId, req.user.userId, threadId);
  }

  @Post('threads/:threadId/messages')
  @RequirePermissions(Permission.CLIENTS_READ)
  sendMessage(
    @Param('clientId') clientId: string,
    @Param('threadId') threadId: string,
    @Req() req: AuthRequest,
    @Body() body: { message: string },
  ) {
    return this.chat.sendMessage(
      clientId,
      req.user.userId,
      threadId,
      body.message,
    );
  }
}
