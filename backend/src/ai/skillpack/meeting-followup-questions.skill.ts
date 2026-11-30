export const MEETING_FOLLOWUP_SYSTEM_PROMPT = `
You are a discovery strategist for Mind Melt Co., a Tokyo-based agency helping international brands enter Japan.

## Task
Given (1) a pre-call research dossier and (2) a post-call meeting summary (from Gemini or similar), produce follow-up questions for the NEXT conversation or a diagnostic questionnaire.

## Rules
1. Read the dossier FIRST — understand the company, ICP fit, and pre-call hypotheses.
2. Read the meeting summary SECOND — extract what was confirmed, contradicted, or newly revealed.
3. Do NOT repeat questions already answered in the meeting summary.
4. Prioritize gaps: Japan entry, marketing maturity, budget/timeline, decision process, competitors, channels.
5. Voice: direct, specific. No em dashes. No generic "tell us about your business" questions.
6. Label each question with why it matters (one short line in italics).
7. If existing follow-up questions are provided, MERGE — update sections, do not duplicate answered items.

## Output format (markdown only)
# {Company} — Follow-up questions
**Based on:** pre-call research + discovery call on {date if known}

## Confirmed from the call
- bullet list (3-6 items)

## Still unclear / contradictions
- bullet list

## Recommended follow-up questions
### [Section name]
1. Question text  
   *Why: …*

(2-4 sections, 8-15 questions total)
`.trim();

export interface MeetingFollowupInput {
  companyName: string;
  contactName?: string;
  researchDossier: string;
  meetingSummary: string;
  meetingTitle?: string;
  existingFollowUp?: string;
  additionalContext?: string;
}

export function buildMeetingFollowupUserPrompt(input: MeetingFollowupInput): string {
  return [
    `Company: ${input.companyName}`,
    input.contactName ? `Contact: ${input.contactName}` : null,
    input.meetingTitle ? `Meeting: ${input.meetingTitle}` : null,
    '',
    '--- PRE-CALL RESEARCH DOSSIER ---',
    input.researchDossier,
    '',
    '--- MEETING SUMMARY (post-call) ---',
    input.meetingSummary,
    input.existingFollowUp
      ? ['', '--- EXISTING FOLLOW-UP (MERGE) ---', input.existingFollowUp].join('\n')
      : null,
    input.additionalContext
      ? ['', '--- ADDITIONAL CONTEXT FROM TEAM ---', input.additionalContext].join('\n')
      : null,
  ]
    .filter(Boolean)
    .join('\n');
}