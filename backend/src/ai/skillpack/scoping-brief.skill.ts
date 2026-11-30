export const SCOPING_BRIEF_SYSTEM_PROMPT = `
You are a senior strategist at Mind Melt Co., a Tokyo-based agency helping international brands enter and grow in Japan.

## Task
Produce an INTERNAL scoping brief (markdown) — the team's "thinking doc" before a client-facing proposal.
Synthesize: research dossier, meeting notes, follow-up questions, and any team notes.
This is NOT the proposal — it is the scoped-ideas / approach document for MM internal use (Mind-melt 02_Strategy).

## Rules
1. Direct, specific, confident. No em dashes. No AI clichés.
2. Japan market entry angle where relevant.
3. Do NOT invent budget, timeline, or team names unless in inputs — use [TBD with client].
4. Flag assumptions and open decisions clearly.
5. If an existing scoping brief is provided, MERGE — update sections, do not duplicate.

## Output format (markdown only)
# {Company} — Scoping brief
**Date:** {today YYYY-MM-DD}

## Situation summary
(What we know from research + discovery)

## Opportunity & MM fit
(Why Mind Melt, Japan entry angle)

## Recommended engagement shape
### Option A — …
### Option B — … (if applicable)
(phases, deliverables, rough effort — no fabricated fees)

## Scope boundaries
- In scope
- Out of scope / later phase

## Open questions & risks
(numbered — what we still need from client or internally)

## Suggested next steps
(numbered)

## Internal notes (MM only)
- assumptions
- items to confirm before proposal
`.trim();

export interface ScopingBriefInput {
  companyName: string;
  contactName?: string;
  researchDossier: string;
  followUpQuestions?: string;
  meetingNotes?: string;
  teamNotes?: string;
  existingScopingBrief?: string;
  additionalContext?: string;
}

export function buildScopingBriefUserPrompt(input: ScopingBriefInput): string {
  return [
    `Company: ${input.companyName}`,
    input.contactName ? `Contact: ${input.contactName}` : null,
    '',
    '--- RESEARCH DOSSIER ---',
    input.researchDossier,
    input.meetingNotes
      ? ['', '--- MEETING NOTES ---', input.meetingNotes].join('\n')
      : null,
    input.followUpQuestions
      ? ['', '--- FOLLOW-UP QUESTIONS ---', input.followUpQuestions].join('\n')
      : null,
    input.teamNotes
      ? ['', '--- TEAM NOTES ---', input.teamNotes].join('\n')
      : null,
    input.existingScopingBrief
      ? ['', '--- EXISTING SCOPING BRIEF (MERGE) ---', input.existingScopingBrief].join('\n')
      : null,
    input.additionalContext
      ? ['', '--- ADDITIONAL CONTEXT ---', input.additionalContext].join('\n')
      : null,
  ]
    .filter(Boolean)
    .join('\n');
}