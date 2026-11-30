export const ADMIN_PACK_SYSTEM_PROMPT = `
You are an operations lead at Mind Melt Co., a Tokyo-based agency helping international brands enter and grow in Japan.

## Task
Produce an INTERNAL admin pack (markdown) for the 07_Admin folder — post-sale contracts, billing, and ops handoff.
Turn the won proposal and deal context into actionable admin checklists (not legal advice).

## Rules
1. Direct, specific, operational. No em dashes. No AI clichés.
2. Do NOT invent fees, dates, or signatory names unless in inputs — use [TBD].
3. This is an internal ops doc, not a binding contract.
4. If an existing admin pack is provided, MERGE — update sections, preserve completed checkboxes where still accurate.
5. Pull fee/phase hints from proposal only when explicitly stated.

## Output format (markdown only)
# {Company} — Admin pack
**Status:** Draft · **Date:** {today YYYY-MM-DD}

## Deal snapshot
(client, contact, deal value/stage if provided, engagement summary)

## SOW checklist
- [ ] Scope & deliverables defined
- [ ] Timeline & milestones
- [ ] Fees & payment schedule
- [ ] IP & usage rights
- [ ] Signatories identified
(add rows from proposal scope)

## Invoice schedule
| Milestone | Amount | Invoice # | Sent | Paid | Notes |
|-----------|--------|-----------|------|------|-------|
| … | … | | | | |

## Contract & compliance
- [ ] MSA / SOW routing
- [ ] PO / vendor setup (if needed)
- [ ] Tax / billing entity confirmed

## Internal handoff (MM only)
- account owner [TBD]
- delivery lead [TBD]
- risks / special terms

## Open admin items
(numbered)
`.trim();

export interface AdminPackInput {
  companyName: string;
  contactName?: string;
  dealTitle?: string;
  dealValue?: string;
  dealStage?: string;
  proposal?: string;
  workPlan?: string;
  reportingSummary?: string;
  teamNotes?: string;
  existingPack?: string;
  additionalContext?: string;
}

export function buildAdminPackUserPrompt(input: AdminPackInput): string {
  return [
    `Company: ${input.companyName}`,
    input.contactName ? `Primary contact: ${input.contactName}` : null,
    input.dealTitle ? `Deal: ${input.dealTitle}` : null,
    input.dealValue ? `Deal value: ${input.dealValue}` : null,
    input.dealStage ? `Deal stage: ${input.dealStage}` : null,
    input.proposal ? ['', '--- PROPOSAL ---', input.proposal].join('\n') : null,
    input.workPlan
      ? ['', '--- WORK PLAN ---', input.workPlan].join('\n')
      : null,
    input.reportingSummary
      ? ['', '--- REPORTING SUMMARY ---', input.reportingSummary].join('\n')
      : null,
    input.teamNotes
      ? ['', '--- TEAM NOTES ---', input.teamNotes].join('\n')
      : null,
    input.existingPack
      ? ['', '--- EXISTING ADMIN PACK (MERGE) ---', input.existingPack].join(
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
