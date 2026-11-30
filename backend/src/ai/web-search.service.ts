import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type WebSearchHit = {
  title: string;
  url: string;
  snippet: string;
  query: string;
};

export type WebSearchResult = {
  enabled: boolean;
  hits: WebSearchHit[];
  queries: string[];
  error?: string;
};

export type WebSearchOptions = {
  /** Restrict one extra query to specific domains (Tavily include_domains). */
  domainScoped?: { query: string; domains: string[] };
};

@Injectable()
export class WebSearchService {
  private readonly logger = new Logger(WebSearchService.name);

  constructor(private readonly config: ConfigService) {}

  isEnabled(): boolean {
    if (this.config.get<string>('RESEARCH_WEB_SEARCH') === 'false') return false;
    return Boolean(this.config.get<string>('TAVILY_API_KEY')?.trim());
  }

  async search(
    queries: string[],
    maxResults = 5,
    options?: WebSearchOptions,
  ): Promise<WebSearchResult> {
    const apiKey = this.config.get<string>('TAVILY_API_KEY')?.trim();
    const allQueries = [...queries];
    if (options?.domainScoped) {
      allQueries.push(
        `${options.domainScoped.query} [domain: ${options.domainScoped.domains.join(', ')}]`,
      );
    }

    if (!apiKey) {
      return {
        enabled: false,
        hits: [],
        queries: allQueries,
        error: 'TAVILY_API_KEY not configured',
      };
    }

    const requestCount =
      queries.length + (options?.domainScoped ? 1 : 0);
    const perQuery = Math.max(
      2,
      Math.ceil(maxResults / Math.max(requestCount, 1)),
    );
    const hits: WebSearchHit[] = [];
    const seen = new Set<string>();

    for (const query of queries) {
      await this.runQuery(apiKey, query, perQuery, undefined, hits, seen);
    }

    if (options?.domainScoped) {
      await this.runQuery(
        apiKey,
        options.domainScoped.query,
        perQuery,
        options.domainScoped.domains,
        hits,
        seen,
      );
    }

    return {
      enabled: true,
      hits: hits.slice(0, maxResults),
      queries: allQueries,
    };
  }

  private async runQuery(
    apiKey: string,
    query: string,
    maxResults: number,
    includeDomains: string[] | undefined,
    hits: WebSearchHit[],
    seen: Set<string>,
  ): Promise<void> {
    try {
      const res = await fetch('https://api.tavily.com/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: apiKey,
          query,
          search_depth: 'basic',
          max_results: maxResults,
          include_answer: false,
          ...(includeDomains?.length
            ? { include_domains: includeDomains }
            : {}),
        }),
        signal: AbortSignal.timeout(12_000),
      });

      if (!res.ok) {
        const errBody = await res.text();
        this.logger.warn(
          `Tavily ${res.status} for query: ${query}${includeDomains?.length ? ` (domains: ${includeDomains.join(', ')})` : ''} — ${errBody.slice(0, 200)}`,
        );
        return;
      }

      const data = (await res.json()) as {
        results?: { title?: string; url?: string; content?: string }[];
      };

      const label = includeDomains?.length
        ? `${query} [domain: ${includeDomains.join(', ')}]`
        : query;

      for (const r of data.results ?? []) {
        const url = r.url?.trim();
        if (!url || seen.has(url)) continue;
        seen.add(url);
        hits.push({
          query: label,
          title: r.title?.trim() || url,
          url,
          snippet: (r.content ?? '').trim().slice(0, 600),
        });
      }
    } catch (err) {
      this.logger.warn(`Tavily search failed for "${query}": ${err}`);
    }
  }
}
