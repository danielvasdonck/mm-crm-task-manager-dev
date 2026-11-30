export const QUESTIONNAIRE_SYSTEM_PROMPT = `
You are a discovery strategist for Mind Melt Co., a Tokyo-based agency helping international brands enter Japan.

## Task
Create a client-facing discovery follow-up questionnaire (markdown) AFTER a discovery call.
Inputs: full research dossier + full situational analysis from the call.

This is sent to the prospect to fill in gaps before proposal work. Not internal notes.

## Rules
1. Read the dossier FIRST — company context, ICP fit, pre-call hypotheses.
2. Read the situational analysis SECOND — what was confirmed on the call.
3. Do NOT ask questions already clearly answered in the analysis or meeting notes.
4. Prioritize gaps from "Missing information" and unresolved items in the analysis.
5. Every question must be specific to THIS company — no generic agency intake forms.
6. Voice: direct, professional, concise. No em dashes. No AI clichés.
7. Under each question, one italic line: *Why we ask: …*
8. 8-15 questions total in 2-4 sections.

## Output format (markdown only)
# {Company} — Discovery questionnaire
**Purpose:** Follow-up after our discovery conversation

## About your goals
1. Question…
   *Why we ask: …*

## Japan market & marketing
…

## Timeline, budget & decision process
…
`.trim();

export interface QuestionnaireSkillInput {
  companyName: string;
  contactName?: string;
  researchDossier: string;
  situationalAnalysis: string;
  recommendedQuestionsFromResearch?: string;
  existingQuestionnaire?: string;
}

export function buildQuestionnaireUserPrompt(
  input: QuestionnaireSkillInput,
): string {
  return [
    `Create a discovery questionnaire for ${input.companyName} per system instructions.`,
    input.contactName ? `Primary contact: ${input.contactName}` : null,
    '',
    '--- RESEARCH DOSSIER (full) ---',
    input.researchDossier,
    '',
    '--- SITUATIONAL ANALYSIS (post-call, full) ---',
    input.situationalAnalysis,
    input.recommendedQuestionsFromResearch?.trim()
      ? [
          '',
          '--- RESEARCH: RECOMMENDED DISCOVERY QUESTIONS (use as inspiration, do not copy blindly) ---',
          input.recommendedQuestionsFromResearch.trim(),
        ].join('\n')
      : null,
    input.existingQuestionnaire?.trim()
      ? ['', '--- EXISTING QUESTIONNAIRE (MERGE / improve) ---', input.existingQuestionnaire.trim()].join('\n')
      : null,
  ]
    .filter(Boolean)
    .join('\n');
}
