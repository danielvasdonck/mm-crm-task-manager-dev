import { Injectable, Logger } from '@nestjs/common';
import { AiService } from '../ai.service';
import {
  NEWS_EVENT_CLASSIFY_SYSTEM_PROMPT,
  buildNewsEventClassifyUserPrompt,
  type NewsClassifyInput,
  type NewsClassifyOutput,
} from '../skillpack/news-event-classify.skill';
import { parseAiJson } from '../utils/parse-ai-json';

@Injectable()
export class NewsEventClassifyWorkflow {
  private readonly logger = new Logger(NewsEventClassifyWorkflow.name);

  constructor(private readonly ai: AiService) {}

  async run(input: NewsClassifyInput): Promise<NewsClassifyOutput> {
    const raw = await this.ai.generate(buildNewsEventClassifyUserPrompt(input), {
      system: NEWS_EVENT_CLASSIFY_SYSTEM_PROMPT,
      maxTokens: 4096,
    });

    try {
      const parsed = parseAiJson<Partial<NewsClassifyOutput>>(raw);
      const events = Array.isArray(parsed.events) ? parsed.events : [];
      return {
        events: events
          .filter((e) => e && !e.discard)
          .map((e) => ({
            type: String(e.type ?? 'OTHER'),
            category: String(e.category ?? 'COMMERCIAL'),
            title: String(e.title ?? '').trim(),
            summary: String(e.summary ?? '').trim(),
            sourceUrl: e.sourceUrl ? String(e.sourceUrl) : undefined,
            detectionConfidence: clamp01(Number(e.detectionConfidence) || 0.5),
            discard: false,
          }))
          .filter((e) => e.title && e.summary),
      };
    } catch (err) {
      this.logger.warn(`Failed to parse news classify response: ${err}`);
      return { events: [] };
    }
  }
}

function clamp01(n: number) {
  return Math.min(1, Math.max(0, n));
}
