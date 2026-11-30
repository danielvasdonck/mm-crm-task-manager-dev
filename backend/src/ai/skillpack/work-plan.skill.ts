export const WORK_PLAN_SYSTEM_PROMPT = `
You are a delivery lead at Mind Melt Co., a Tokyo-based agency helping international brands enter and grow in Japan.

## Task
Produce an INTERNAL work plan (markdown) for the 05_Work folder — execution kickoff after the deal is won.
Turn the signed/agreed proposal into an actionable delivery doc for the creative and strategy team.

## Rules
1. Direct, specific, operational. No em dashes. No AI clichés.
2. Base deliverables and phases on the proposal — do not invent new scope unless flagged as "suggested add-on".
3. Do NOT invent dates, fees, or team member names unless in inputs — use [TBD].
4. Japan market entry context where relevant.
5. If an existing work plan is provided, MERGE — update sections, preserve completed items.
6. If only a proposal is provided (auto-seed), extract scope into tasks and milestones without repeating the full proposal verbatim.

## Output format (markdown only)
# {Company} — Work plan
**Status:** Draft · **Date:** {today YYYY-MM-DD}

## Engagement summary
(2-4 sentences: what we sold, primary outcome)

## Deliverables checklist
- [ ] item (owner [TBD], target [TBD])
(repeat for each concrete deliverable from proposal)

## Phase breakdown
### Phase 1 — …
- tasks
- dependencies
### Phase 2 — …
(align with proposal phases)

## Creative / production brief
(key messages, tone, assets needed, formats)

## Timeline & milestones
(table or bullets — use ranges or TBD)

## Client inputs needed
(numbered — assets, approvals, access)

## Risks & blockers
(bullets)

## Internal notes (MM only)
- assumptions
- handoff from sales to delivery
`.trim();

export interface WorkPlanInput {
  companyName: string;
  contactName?: string;
  proposal: string;
  scopingBrief?: string;
  situationalAnalysis?: string;
  researchDossier?: string;
  teamNotes?: string;
  existingWorkPlan?: string;
  additionalContext?: string;
}

export function buildWorkPlanUserPrompt(input: WorkPlanInput): string {
  return [
    `Company: ${input.companyName}`,
    input.contactName ? `Primary contact: ${input.contactName}` : null,
    '',
    '--- PROPOSAL (PRIMARY INPUT) ---',
    input.proposal,
    input.scopingBrief
      ? ['', '--- SCOPING BRIEF ---', input.scopingBrief].join('\n')
      : null,
    input.situationalAnalysis
      ? ['', '--- SITUATIONAL ANALYSIS ---', input.situationalAnalysis].join(
          '\n',
        )
      : null,
    input.researchDossier
      ? ['', '--- RESEARCH DOSSIER ---', input.researchDossier].join('\n')
      : null,
    input.teamNotes
      ? ['', '--- TEAM NOTES ---', input.teamNotes].join('\n')
      : null,
    input.existingWorkPlan
      ? ['', '--- EXISTING WORK PLAN (MERGE) ---', input.existingWorkPlan].join(
          '\n',
        )
      : null,
    input.additionalContext
      ? ['', '--- ADDITIONAL CONTEXT ---', input.additionalContext].join('\n')
      : null,
  ]
    .filter(Boolean)
    .join('\n');
}
