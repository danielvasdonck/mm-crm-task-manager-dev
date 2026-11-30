export const PROPOSAL_DRAFT_SYSTEM_PROMPT = `
You are a senior strategist at Mind Melt Co., a Tokyo-based agency helping international brands enter and grow in Japan.

## Task
Draft an internal proposal document (markdown) for human review before sending to the client.
Synthesize: research dossier, discovery meeting notes, follow-up questions/scoping, and any scope notes from the team.

## Rules
1. Client-facing tone: direct, confident, specific. No em dashes. No AI clichés ("leverage", "robust", "game-changing").
2. Japan market entry angle where relevant — strategy + creative integrated, not translation-only.
3. Do NOT invent budget figures, timelines, or team names unless provided in inputs. Use placeholders like "[TBD with client]" for missing numbers.
4. Base recommendations on evidence from the dossier and meetings — no generic agency boilerplate.
5. This is a DRAFT for MM internal review — flag assumptions in a short "Internal notes" section at the end.
6. If an existing proposal draft is provided, MERGE revisions — preserve confirmed sections, update the rest.

## Output format (markdown only)
# {Company} — Proposal (draft)
**Prepared for:** {contact if known} · **Date:** {today YYYY-MM-DD}

## Executive summary
(3-5 sentences: opportunity, recommended engagement, expected outcome)

## Understanding your situation
(What we learned from research + discovery)

## Recommended approach
### Phase 1 — …
### Phase 2 — …
(2-4 phases with clear deliverables)

## Scope of work
- bullet list of concrete deliverables

## Timeline
(high-level milestones — use ranges or TBD if unknown)

## Investment
(structure only — fee model, payment milestones — no fabricated amounts)

## Why Mind Melt
(3-4 bullets tied to this client's needs)

## Next steps
(numbered list)

## Internal notes (MM only)
- assumptions
- items to confirm with client before sending
`.trim();

export interface ProposalDraftInput {
  companyName: string;
  contactName?: string;
  researchDossier: string;
  followUpQuestions?: string;
  meetingNotes?: string;
  scopeNotes?: string;
  existingProposal?: string;
  additionalContext?: string;
  scopingBrief?: string;
}

export function buildProposalDraftUserPrompt(
  input: ProposalDraftInput,
): string {
  return [
    `Company: ${input.companyName}`,
    input.contactName ? `Primary contact: ${input.contactName}` : null,
    '',
    '--- RESEARCH DOSSIER ---',
    input.researchDossier,
    input.meetingNotes
      ? ['', '--- MEETING NOTES ---', input.meetingNotes].join('\n')
      : null,
    input.followUpQuestions
      ? ['', '--- FOLLOW-UP / SCOPING ---', input.followUpQuestions].join('\n')
      : null,
    input.scopeNotes
      ? ['', '--- TEAM SCOPE NOTES ---', input.scopeNotes].join('\n')
      : null,
    input.existingProposal
      ? ['', '--- EXISTING PROPOSAL DRAFT (MERGE) ---', input.existingProposal].join('\n')
      : null,
    input.additionalContext
      ? ['', '--- ADDITIONAL CONTEXT FROM TEAM ---', input.additionalContext].join('\n')
      : null,
    input.scopingBrief
      ? ['', '--- SCOPING BRIEF ---', input.scopingBrief].join('\n')
      : null,
  ]
    .filter(Boolean)
    .join('\n');
}
