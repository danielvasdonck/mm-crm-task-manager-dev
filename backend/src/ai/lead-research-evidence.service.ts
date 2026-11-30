import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  runLeadResearchDeterministicChecks,
  type LeadResearchDeterministicChecks,
} from './utils/lead-research-checks.util';
import { WebSearchService, type WebSearchResult } from './web-search.service';

export type LeadResearchEvidenceBundle = {
  deterministic: LeadResearchDeterministicChecks;
  webSearch: WebSearchResult;
  evidenceMarkdown: string;
};

@Injectable()
export class LeadResearchEvidenceService {
  constructor(
    private readonly webSearch: WebSearchService,
    private readonly config: ConfigService,
  ) {}

  async gather(input: {
    companyName: string;
    contactName: string;
    email: string;
    website?: string | null;
  }): Promise<LeadResearchEvidenceBundle> {
    const deterministic = runLeadResearchDeterministicChecks({
      email: input.email,
      website: input.website,
    });

    const queries = buildResearchSearchQueries(input);
    const domain = normalizeWebsiteDomain(input.website);
    const maxResults =
      Number(this.config.get('RESEARCH_WEB_SEARCH_MAX_RESULTS')) || 5;

    const webSearch = this.webSearch.isEnabled()
      ? await this.webSearch.search(queries, maxResults, {
          domainScoped: domain
            ? {
                query: `"${input.companyName.trim()}" company`,
                domains: [domain],
              }
            : undefined,
        })
      : {
          enabled: false,
          hits: [],
          queries,
          error: 'Web search disabled or no API key',
        };

    const evidenceMarkdown = formatEvidenceMarkdown(deterministic, webSearch);

    return { deterministic, webSearch, evidenceMarkdown };
  }
}

function normalizeWebsiteDomain(
  website?: string | null,
): string | undefined {
  if (!website?.trim()) return undefined;
  try {
    const withProto = website.includes('://') ? website : `https://${website}`;
    const host = new URL(withProto).hostname
      .replace(/^www\./i, '')
      .toLowerCase();
    return host || undefined;
  } catch {
    return undefined;
  }
}

function buildResearchSearchQueries(input: {
  companyName: string;
  contactName: string;
}): string[] {
  const company = input.companyName.trim();
  const contact = input.contactName.trim();

  const q: string[] = [
    `"${company}" company`,
    `"${company}" Japan market OR Japan entry`,
  ];

  if (contact && contact.split(' ').length >= 2) {
    q.push(`"${contact}" "${company}"`);
  }

  return [...new Set(q)].slice(0, 4);
}

function formatEvidenceMarkdown(
  deterministic: LeadResearchDeterministicChecks,
  webSearch: WebSearchResult,
): string {
  const parts: string[] = [deterministic.summaryMarkdown];

  parts.push(
    '',
    '## Retrieved web results (use for verification; cite as [Search: title])',
  );

  if (!webSearch.enabled) {
    parts.push(
      `(Web search not run — ${webSearch.error ?? 'disabled'}. Do not claim external verification beyond website/intake.)`,
    );
    return parts.join('\n');
  }

  if (!webSearch.hits.length) {
    parts.push(
      `(Queries ran but no results: ${webSearch.queries.join(' | ')}. Say "Unverified" for external claims.)`,
    );
    return parts.join('\n');
  }

  for (const [i, hit] of webSearch.hits.entries()) {
    parts.push(
      '',
      `### [${i + 1}] ${hit.title}`,
      `- URL: ${hit.url}`,
      `- Query: ${hit.query}`,
      `- Snippet: ${hit.snippet || '(no snippet)'}`,
    );
  }

  return parts.join('\n');
}
