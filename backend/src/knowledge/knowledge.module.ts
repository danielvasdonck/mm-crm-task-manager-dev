import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { ChunkerService } from './chunker.service';
import { EmbeddingsService } from './embeddings.service';
import { KnowledgeChatService } from './knowledge-chat.service';
import { KnowledgeController } from './knowledge.controller';
import { KnowledgeCorpusService } from './knowledge-corpus.service';
import { KnowledgeIndexService } from './knowledge-index.service';
import { QdrantService } from './qdrant.service';

@Module({
  imports: [AiModule],
  controllers: [KnowledgeController],
  providers: [
    EmbeddingsService,
    QdrantService,
    ChunkerService,
    KnowledgeCorpusService,
    KnowledgeIndexService,
    KnowledgeChatService,
  ],
  exports: [KnowledgeIndexService],
})
export class KnowledgeModule {}
