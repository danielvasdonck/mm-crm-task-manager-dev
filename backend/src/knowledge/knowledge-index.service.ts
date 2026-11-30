import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ChunkerService } from './chunker.service';
import { EmbeddingsService } from './embeddings.service';
import { KnowledgeCorpusService } from './knowledge-corpus.service';
import { QdrantService } from './qdrant.service';
import type { CorpusChunk } from './types';

const EMBED_BATCH = 32;
const DEBOUNCE_MS = 5_000;

@Injectable()
export class KnowledgeIndexService {
  private readonly logger = new Logger(KnowledgeIndexService.name);
  private readonly pending = new Map<string, NodeJS.Timeout>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly corpus: KnowledgeCorpusService,
    private readonly chunker: ChunkerService,
    private readonly embeddings: EmbeddingsService,
    private readonly qdrant: QdrantService,
  ) {}

  /**
   * Fire-and-forget debounced full reindex.
   * Safe to call after every corpus write.
   */
  scheduleClientReindex(clientId: string) {
    const existing = this.pending.get(clientId);
    if (existing) clearTimeout(existing);

    const timer = setTimeout(() => {
      this.pending.delete(clientId);
      void this.reindexClient(clientId).catch((err) =>
        this.logger.warn(
          `Scheduled reindex failed for ${clientId}: ${err instanceof Error ? err.message : err}`,
        ),
      );
    }, DEBOUNCE_MS);

    this.pending.set(clientId, timer);
    this.logger.debug(
      `Scheduled knowledge reindex for ${clientId} in ${DEBOUNCE_MS}ms`,
    );
  }

  /** Resolve lead → client (no-op if lead not promoted yet). */
  async scheduleLeadReindex(leadId: string) {
    const lead = await this.prisma.lead.findUnique({
      where: { id: leadId },
      select: { clientId: true },
    });
    if (lead?.clientId) this.scheduleClientReindex(lead.clientId);
  }

  async reindexClient(clientId: string) {
    const sources = await this.corpus.gatherForClient(clientId);
    await this.qdrant.deleteByClient(clientId);

    let pointCount = 0;
    for (const source of sources) {
      pointCount += await this.upsertSourceChunks(source);
    }

    const indexedAt = new Date();
    await this.prisma.client.update({
      where: { id: clientId },
      data: { knowledgeIndexedAt: indexedAt },
    });

    this.logger.log(
      `Reindexed client ${clientId}: ${sources.length} sources, ${pointCount} chunks`,
    );
    return {
      sources: sources.length,
      chunks: pointCount,
      indexedAt: indexedAt.toISOString(),
    };
  }

  /** Remove one source from Qdrant (e.g. after delete). */
  async removeSource(clientId: string, sourceId: string) {
    await this.qdrant.deleteBySource(clientId, sourceId);
    this.scheduleClientReindex(clientId);
  }

  async getStatus(clientId: string) {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
      select: { knowledgeIndexedAt: true },
    });
    if (!client) {
      return {
        indexedAt: null,
        corpusUpdatedAt: null,
        stale: true,
        sources: 0,
      };
    }

    const corpusUpdatedAt = await this.corpus.latestCorpusUpdate(clientId);
    const indexedAt = client.knowledgeIndexedAt;
    const stale =
      !indexedAt || (corpusUpdatedAt != null && corpusUpdatedAt > indexedAt);

    // cheap source count without full gather text
    const sources = await this.corpus.countSources(clientId);

    return {
      indexedAt: indexedAt?.toISOString() ?? null,
      corpusUpdatedAt: corpusUpdatedAt?.toISOString() ?? null,
      stale,
      sources,
    };
  }

  private async upsertSourceChunks(source: CorpusChunk): Promise<number> {
    const pieces = this.chunker.chunk(source.text);
    if (!pieces.length) return 0;

    let count = 0;
    for (let offset = 0; offset < pieces.length; offset += EMBED_BATCH) {
      const batch = pieces.slice(offset, offset + EMBED_BATCH);
      const vectors = await this.embeddings.embedMany(batch.map((p) => p.text));

      const points = batch.map((piece, j) => {
        const chunkIndex = offset + j;
        return {
          id: this.qdrant.pointId(
            source.clientId,
            source.sourceType,
            source.sourceId,
            chunkIndex,
          ),
          vector: vectors[j],
          payload: {
            clientId: source.clientId,
            leadId: source.leadId ?? null,
            sourceType: source.sourceType,
            sourceId: source.sourceId,
            title: source.title,
            slot: source.slot ?? null,
            chunkIndex,
            text: piece.text,
            updatedAt: source.updatedAt ?? null,
            sectionTitle: piece.sectionTitle,
            headingPath:
              piece.headingPath.length > 0
                ? piece.headingPath.join(' > ')
                : null,
            tokenEstimate: piece.tokenEstimate,
          },
        };
      });

      await this.qdrant.upsertPoints(points);
      count += points.length;
    }
    return count;
  }
}
