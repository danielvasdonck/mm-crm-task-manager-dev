import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import { QdrantClient } from '@qdrant/js-client-rest';
import { EmbeddingsService } from './embeddings.service';
import type { IndexedPointPayload } from './types';

@Injectable()
export class QdrantService implements OnModuleInit {
  private readonly logger = new Logger(QdrantService.name);
  private client!: QdrantClient;
  private collection!: string;

  constructor(
    private readonly config: ConfigService,
    private readonly embeddings: EmbeddingsService,
  ) {}

  async onModuleInit() {
    const url =
      this.config.get<string>('QDRANT_URL') ?? 'http://localhost:6333';
    this.collection =
      this.config.get<string>('QDRANT_COLLECTION') ?? 'mm_crm_knowledge';
    this.client = new QdrantClient({ url });
    await this.ensureCollection();
  }

  private async ensureCollection() {
    const exists = await this.client.collectionExists(this.collection);
    if (!exists.exists) {
      await this.client.createCollection(this.collection, {
        vectors: {
          size: this.embeddings.dims,
          distance: 'Cosine',
        },
      });
      this.logger.log(`Created Qdrant collection ${this.collection}`);
    }

    for (const field of ['clientId', 'sourceId', 'sourceType'] as const) {
      try {
        await this.client.createPayloadIndex(this.collection, {
          field_name: field,
          field_schema: 'keyword',
        });
      } catch {
        // already indexed
      }
    }

    try {
      await this.client.createPayloadIndex(this.collection, {
        field_name: 'chunkIndex',
        field_schema: 'integer',
      });
    } catch {
      // already indexed
    }
  }

  pointId(
    clientId: string,
    sourceType: string,
    sourceId: string,
    chunkIndex: number,
  ) {
    const hex = createHash('sha256')
      .update(`${clientId}:${sourceType}:${sourceId}:${chunkIndex}`)
      .digest('hex');
    return [
      hex.slice(0, 8),
      hex.slice(8, 12),
      '5' + hex.slice(13, 16),
      ((parseInt(hex.slice(16, 18), 16) & 0x3f) | 0x80)
        .toString(16)
        .padStart(2, '0') + hex.slice(18, 20),
      hex.slice(20, 32),
    ].join('-');
  }

  async deleteBySource(clientId: string, sourceId: string) {
    await this.client.delete(this.collection, {
      wait: true,
      filter: {
        must: [
          { key: 'clientId', match: { value: clientId } },
          { key: 'sourceId', match: { value: sourceId } },
        ],
      },
    });
  }

  async deleteByClient(clientId: string) {
    await this.client.delete(this.collection, {
      wait: true,
      filter: {
        must: [{ key: 'clientId', match: { value: clientId } }],
      },
    });
  }

  async upsertPoints(
    points: {
      id: string;
      vector: number[];
      payload: IndexedPointPayload;
    }[],
  ) {
    if (!points.length) return;
    await this.client.upsert(this.collection, {
      wait: true,
      points: points.map((p) => ({
        id: p.id,
        vector: p.vector,
        payload: p.payload as unknown as Record<string, unknown>,
      })),
    });
  }

  async search(clientId: string, vector: number[], limit = 8) {
    return this.client.search(this.collection, {
      vector,
      limit,
      with_payload: true,
      filter: {
        must: [{ key: 'clientId', match: { value: clientId } }],
      },
    });
  }

  /** Fetch sibling chunks for parent-section expansion (±radius by chunkIndex). */
  async fetchSiblingChunks(
    clientId: string,
    sourceId: string,
    chunkIndex: number,
    radius = 1,
  ): Promise<IndexedPointPayload[]> {
    const min = Math.max(0, chunkIndex - radius);
    const max = chunkIndex + radius;

    const result = await this.client.scroll(this.collection, {
      limit: 64,
      with_payload: true,
      with_vector: false,
      filter: {
        must: [
          { key: 'clientId', match: { value: clientId } },
          { key: 'sourceId', match: { value: sourceId } },
          {
            key: 'chunkIndex',
            range: { gte: min, lte: max },
          },
        ],
      },
    });

    return (result.points ?? [])
      .map((p) => p.payload as unknown as IndexedPointPayload)
      .filter((p) => p?.text);
  }
}
