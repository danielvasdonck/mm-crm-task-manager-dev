import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';

@Injectable()
export class EmbeddingsService {
  private readonly logger = new Logger(EmbeddingsService.name);
  private openai?: OpenAI;

  constructor(private readonly config: ConfigService) {
    if (this.provider === 'openai') {
      this.openai = new OpenAI({
        apiKey: this.config.getOrThrow('OPENAI_API_KEY'),
      });
    }
  }

  get provider() {
    return this.config.get<string>('EMBEDDING_PROVIDER') ?? 'openai';
  }

  get dims() {
    return Number(this.config.get('EMBEDDING_DIMS') ?? 1536);
  }

  get model() {
    return (
      this.config.get<string>('EMBEDDING_MODEL') ?? 'text-embedding-3-small'
    );
  }

  async embedMany(texts: string[]): Promise<number[][]> {
    if (!texts.length) return [];
    if (this.provider === 'voyage') return this.embedVoyage(texts);
    return this.embedOpenAI(texts);
  }

  async embedQuery(text: string): Promise<number[]> {
    const [v] = await this.embedMany([text]);
    return v;
  }

  private async embedOpenAI(texts: string[]): Promise<number[][]> {
    if (!this.openai) throw new Error('OpenAI client not configured');
    const res = await this.openai.embeddings.create({
      model: this.model,
      input: texts,
    });
    return res.data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
  }

  private async embedVoyage(texts: string[]): Promise<number[][]> {
    const apiKey = this.config.getOrThrow<string>('VOYAGE_API_KEY');
    const res = await fetch('https://api.voyageai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        input: texts,
        input_type: 'document',
      }),
    });
    if (!res.ok) throw new Error(`Voyage embed failed: ${await res.text()}`);
    const data = (await res.json()) as {
      data: { embedding: number[]; index: number }[];
    };
    return data.data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
  }
}
