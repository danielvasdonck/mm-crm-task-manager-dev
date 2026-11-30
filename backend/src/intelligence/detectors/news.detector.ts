import { Injectable } from '@nestjs/common';
import {
  BusinessEventCategory,
  BusinessEventType,
} from '@prisma/client';
import { WebSearchService } from '../../ai/web-search.service';
import { NewsEventClassifyWorkflow } from '../../ai/workflows/news-event-classify.workflow';
import type { DetectedEventCandidate } from '../types';
import { makeDedupeKey } from '../utils/dedupe';

const TYPE_MAP: Record<string, BusinessEventType> = {
  WEBSITE_CHANGED: BusinessEventType.WEBSITE_CHANGED,
  PRICING_CHANGED: BusinessEventType.PRICING_CHANGED,
  PRODUCT_LAUNCH: BusinessEventType.PRODUCT_LAUNCH,
  FUNDING: BusinessEventType.FUNDING,
  ACQUISITION: BusinessEventType.ACQUISITION,
  PARTNERSHIP: BusinessEventType.PARTNERSHIP,
  EXPANSION: BusinessEventType.EXPANSION,
  EXEC_CHANGE: BusinessEventType.EXEC_CHANGE,
  COMPETITOR_MOVE: BusinessEventType.COMPETITOR_MOVE,
  TECH_STACK_CHANGED: BusinessEventType.TECH_STACK_CHANGED,
  OTHER: BusinessEventType.OTHER,
};

const CATEGORY_MAP: Record<string, BusinessEventCategory> = {
  COMMERCIAL: BusinessEventCategory.COMMERCIAL,
  ORGANIZATIONAL: BusinessEventCategory.ORGANIZATIONAL,
  DIGITAL_PRESENCE: BusinessEventCategory.DIGITAL_PRESENCE,
  COMPETITIVE: BusinessEventCategory.COMPETITIVE,
  TECHNICAL: BusinessEventCategory.TECHNICAL,
};

@Injectable()
export class NewsDetector {
  constructor(
    private readonly classifyAi: NewsEventClassifyWorkflow,
    private readonly webSearch: WebSearchService,
  ) {}

  async detect(
    companyName: string,
    website?: string | null,
  ): Promise<DetectedEventCandidate[]> {
    if (!this.webSearch.isEnabled()) return [];

    const company = companyName.trim();
    if (!company) return [];

    const queries = [
      `"${company}" funding OR raised OR Series`,
      `"${company}" launches OR "product launch" OR announces`,
      `"${company}" CEO OR "appointed" OR acquires OR partnership`,
    ];

    const result = await this.webSearch.search(queries, 6);
    if (!result.hits.length) return [];

    const searchHitsMarkdown = result.hits
      .map(
        (h, i) =>
          `${i + 1}. [${h.title}](${h.url})\n   ${h.snippet}\n   query: ${h.query}`,
      )
      .join('\n\n');

    const classified = await this.classifyAi.run({
      companyName: company,
      website,
      searchHitsMarkdown,
    });

    const candidates: DetectedEventCandidate[] = [];
    for (const e of classified.events) {
      const type = TYPE_MAP[e.type.toUpperCase()] ?? BusinessEventType.OTHER;
      const category =
        CATEGORY_MAP[e.category.toUpperCase()] ??
        BusinessEventCategory.COMMERCIAL;
      if (e.detectionConfidence < 0.6) continue;

      candidates.push({
        category,
        type,
        title: e.title,
        summary: e.summary,
        sourceUrl: e.sourceUrl,
        evidence: { searchHitsMarkdown: searchHitsMarkdown.slice(0, 4000) },
        detectionConfidence: e.detectionConfidence,
        dedupeKey: makeDedupeKey({
          type,
          sourceUrl: e.sourceUrl,
          contentHash: e.title.slice(0, 40),
        }),
      });
    }
    return candidates;
  }
}
