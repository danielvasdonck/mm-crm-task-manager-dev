import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AIProvider, AiGenerateOptions } from '../ai-provider.interface';
import type { AiGenerateResult } from '../ai-provider.interface';

@Injectable()
export class ClaudeProvider implements AIProvider {
  constructor(private readonly config: ConfigService) {}

  async generate(prompt: string, options?: AiGenerateOptions): Promise<AiGenerateResult> {
    const apiKey = this.config.getOrThrow<string>('ANTHROPIC_API_KEY');
    const model =
      this.config.get<string>('AI_MODEL') ?? 'claude-sonnet-4-20250514';

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: options?.maxTokens ?? 8192,
        system: options?.system,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!res.ok) {
      throw new Error(`Claude API error: ${await res.text()}`);
    }

    const data = (await res.json()) as {
      content: { type: string; text: string }[];
      usage?: {
        input_tokens?: number;
        output_tokens?: number;
        cache_creation_input_tokens?: number;
        cache_read_input_tokens?: number;
      };
    };

    return {
      text: data.content.find((c) => c.type === 'text')?.text ?? '',
      model,
      usage: {
        inputTokens: data.usage?.input_tokens ?? 0,
        outputTokens: data.usage?.output_tokens ?? 0,
        cacheReadTokens: data.usage?.cache_read_input_tokens ?? 0,
        cacheWriteTokens: data.usage?.cache_creation_input_tokens ?? 0,
      },
    };
  }
}
