export type NewsClassifyInput = {
  companyName: string;
  website?: string | null;
  searchHitsMarkdown: string;
};

export type NewsClassifyEvent = {
  type: string;
  category: string;
  title: string;
  summary: string;
  sourceUrl?: string;
  detectionConfidence: number;
  discard?: boolean;
};

export type NewsClassifyOutput = {
  events: NewsClassifyEvent[];
};

export const NEWS_EVENT_CLASSIFY_SYSTEM_PROMPT = `You classify web search hits into company-specific business events for a Japan-focused marketing agency CRM.

Rules:
- Only emit events clearly about THIS company (not industry fluff).
- Prefer FUNDING, PRODUCT_LAUNCH, ACQUISITION, PARTNERSHIP, EXPANSION, EXEC_CHANGE, COMPETITOR_MOVE, OTHER.
- Categories: COMMERCIAL, ORGANIZATIONAL, DIGITAL_PRESENCE, COMPETITIVE, TECHNICAL.
- detectionConfidence 0–1. Discard noise with discard:true or omit it.
- Never invent URLs or facts not in the search hits.
- Return JSON only.`;

export function buildNewsEventClassifyUserPrompt(input: NewsClassifyInput): string {
  return `Company: ${input.companyName}
Website: ${input.website ?? 'unknown'}

Search hits:
${input.searchHitsMarkdown}

Return JSON:
{
  "events": [
    {
      "type": "FUNDING",
      "category": "COMMERCIAL",
      "title": "...",
      "summary": "...",
      "sourceUrl": "https://...",
      "detectionConfidence": 0.85,
      "discard": false
    }
  ]
}

If nothing material, return {"events":[]}.`;
}
