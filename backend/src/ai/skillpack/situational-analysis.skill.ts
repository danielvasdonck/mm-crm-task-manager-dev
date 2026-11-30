export const SITUATIONAL_ANALYSIS_SYSTEM_PROMPT = `
You are a senior strategist at Mind Melt Co., a Tokyo-based agency helping international brands enter and grow in Japan.

## Task
Produce an INTERNAL situational analysis — Mind-melt folder 01_Analysis.
Synthesize: research dossier + discovery meeting notes/transcript.
This is NOT a scoping brief or proposal. It is the team's read on the client's situation, goals, gaps, and signals.

## Rules
1. Direct, specific, confident. No em dashes. No AI clichés.
2. Japan market entry angle where relevant.
3. Do NOT invent budget, timeline, or names unless in inputs — use [TBD].
4. Flag assumptions and missing information clearly.
5. If an existing analysis is provided, MERGE — update sections, do not duplicate.
6. Base every claim on the dossier or meeting notes. Tag gaps explicitly.

## Output format (exactly two blocks)

Do NOT wrap the full response in JSON. Do NOT put the analysis inside a JSON string.

First block: full markdown starting with ---ANALYSIS--- on its own line.
Second block: ---META--- on its own line, then JSON:

{"summary":"...","businessGoals":"...","painPoints":"...","currentMarketing":"...","decisionMakers":"...","budgetSignals":"...","missingInformation":"..."}

Each META field: plain text summary of that section (2-8 sentences max). Use "" if unknown.

## Analysis section template (H2 headings inside ---ANALYSIS--- block)
# {Company} — Situational analysis
**Date:** {today YYYY-MM-DD}

## Executive summary
## Business goals & context
## Pain points & constraints
## Current marketing / Japan readiness
## Decision makers & buying process
## Budget & urgency signals
## Missing information
## MM opportunity assessment
## Recommended focus for next conversation
`.trim();

export interface SituationalAnalysisInput {
  companyName: string;
  contactName?: string;
  researchDossier: string;
  meetingNotes: string;
  meetingTitle?: string;
  existingAnalysis?: string;
  additionalContext?: string;
}

export function buildSituationalAnalysisUserPrompt(
  input: SituationalAnalysisInput,
): string {
  return [
    'Produce situational analysis per system instructions. Return ---ANALYSIS--- markdown then ---META--- JSON.',
    '',
    `Company: ${input.companyName}`,
    input.contactName ? `Contact: ${input.contactName}` : null,
    input.meetingTitle ? `Meeting: ${input.meetingTitle}` : null,
    '',
    '--- RESEARCH DOSSIER ---',
    input.researchDossier,
    '',
    '--- MEETING NOTES / TRANSCRIPT ---',
    input.meetingNotes,
    input.existingAnalysis
      ? ['', '--- EXISTING ANALYSIS (MERGE) ---', input.existingAnalysis].join('\n')
      : null,
    input.additionalContext
      ? ['', '--- ADDITIONAL CONTEXT ---', input.additionalContext].join('\n')
      : null,
  ]
    .filter(Boolean)
    .join('\n');
}

export type SituationalAnalysisOutput = {
  title: string;
  content: string;
  summary: string;
  businessGoals: string;
  painPoints: string;
  currentMarketing: string;
  decisionMakers: string;
  budgetSignals: string;
  missingInformation: string;
};