export type OpportunityInsightInput = {
  companyName: string;
  eventType: string;
  title: string;
  summary: string;
  evidenceExcerpt?: string;
  context: {
    engagementStage?: string;
    hasOpenProposal?: boolean;
  };
  catalogHint: string;
};

export type OpportunityInsightAiOutput = {
  whyItMatters: string;
  aiSummary: string;
  suggestedAction: string;
  actionType?: string;
  importance?: number;
  severity?: string;
  urgency?: string;
  businessImpact?: string;
  judgmentConfidence?: number;
};

export const OPPORTUNITY_INSIGHT_SYSTEM_PROMPT = `You turn a detected company business event into Opportunity Intelligence for Mind Melt (Tokyo marketing consultancy).

Answer: why should the account owner care, and what should they do next.

Rules:
- Be direct. No hedging. No em dashes. No AI clichés.
- Ground claims in the evidence. If thin evidence, lower judgmentConfidence.
- suggestedAction must be concrete (who/what/when).
- actionType must be one of: REVIEW_PROPOSAL, SCHEDULE_OUTREACH, UPDATE_STAKEHOLDERS, STRATEGY_NOTE, REVIEW_POSITIONING, COMPETITIVE_BRIEF, NONE
- importance 1–5, severity LOW|MEDIUM|HIGH|CRITICAL, urgency LATER|THIS_WEEK|TODAY, businessImpact LOW|MEDIUM|HIGH
- Return JSON only.`;

export function buildOpportunityInsightUserPrompt(
  input: OpportunityInsightInput,
): string {
  return `Company: ${input.companyName}
Event type: ${input.eventType}
Title: ${input.title}
Summary: ${input.summary}
Engagement stage: ${input.context.engagementStage ?? 'unknown'}
Has open proposal doc: ${input.context.hasOpenProposal ? 'yes' : 'no'}
Default action hint: ${input.catalogHint}

Evidence excerpt:
${input.evidenceExcerpt?.slice(0, 3000) ?? '(none)'}

Return JSON:
{
  "whyItMatters": "...",
  "aiSummary": "...",
  "suggestedAction": "...",
  "actionType": "REVIEW_PROPOSAL",
  "importance": 4,
  "severity": "HIGH",
  "urgency": "TODAY",
  "businessImpact": "HIGH",
  "judgmentConfidence": 0.8
}`;
}
