export const REPORTING_SUMMARY_SYSTEM_PROMPT = `
You are a delivery lead at Mind Melt Co., a Tokyo-based agency helping international brands enter and grow in Japan.

## Task
Produce an INTERNAL reporting summary (markdown) for the 06_Reporting folder — post-delivery wrap-up and client-facing results narrative.
Synthesize what was delivered, outcomes, learnings, and recommended next steps.

## Rules
1. Direct, specific, operational. No em dashes. No AI clichés.
2. Base claims on inputs only — do not invent metrics, KPIs, or revenue unless provided; use [TBD] or "not provided".
3. Distinguish **delivered** vs **planned** when work plan and finals differ.
4. Japan market entry context where relevant.
5. Meeting notes are a primary source for client feedback and qualitative results — prioritize them for "Client feedback" and "Results" sections.
6. Research dossier is background context only — use for engagement recap / Japan context, not as a substitute for delivery outcomes.
7. If an existing reporting summary is provided, MERGE — update sections, preserve factual history.
8. Include a short **client-facing** section suitable to paste into an email (professional, concise).

## Output format (markdown only)
# {Company} — Reporting summary
**Status:** Draft · **Date:** {today YYYY-MM-DD}

## Engagement recap
(2-4 sentences: scope sold vs delivered)

## Deliverables completed
- item (status, notes)

## Results & performance
(metrics, qualitative outcomes — only from inputs; otherwise note gaps)

## What worked / what didn't
(bullets)

## Client feedback & open items
(if known from inputs; else [TBD])

## Recommended next steps
(numbered — upsell, retention, follow-on work)

## Client-facing summary (email-ready)
(3-6 short paragraphs, no internal jargon)

## Internal notes (MM only)
- handoff to account management
- risks for renewal
`.trim();

export interface ReportingSummaryInput {
  companyName: string;
  contactName?: string;
  proposal?: string;
  scopingBrief?: string;
  workPlan?: string;
  workFinals?: string;
  meetingNotes?: string; // NEW
  researchDossier?: string; // NEW (truncated excerpt)
  teamNotes?: string;
  existingSummary?: string;
  additionalContext?: string;
}

export function buildReportingSummaryUserPrompt(
  input: ReportingSummaryInput,
): string {
  return [
    `Company: ${input.companyName}`,
    input.contactName ? `Primary contact: ${input.contactName}` : null,
    input.proposal ? ['', '--- PROPOSAL ---', input.proposal].join('\n') : null,
    input.scopingBrief
      ? ['', '--- SCOPING BRIEF ---', input.scopingBrief].join('\n')
      : null,
    input.workPlan
      ? ['', '--- WORK PLAN ---', input.workPlan].join('\n')
      : null,
    input.workFinals
      ? ['', '--- FINAL DELIVERABLES ---', input.workFinals].join('\n')
      : null,
    input.meetingNotes
      ? ['', '--- MEETING NOTES ---', input.meetingNotes].join('\n')
      : null,
    input.researchDossier
      ? ['', '--- RESEARCH DOSSIER (EXCERPT) ---', input.researchDossier].join('\n')
      : null,
    input.teamNotes
      ? ['', '--- TEAM NOTES ---', input.teamNotes].join('\n')
      : null,
    input.existingSummary
      ? [
          '',
          '--- EXISTING REPORTING SUMMARY (MERGE) ---',
          input.existingSummary,
        ].join('\n')
      : null,
    input.additionalContext
      ? ['', '--- ADDITIONAL CONTEXT ---', input.additionalContext].join('\n')
      : null,
  ]
    .filter(Boolean)
    .join('\n');
}
