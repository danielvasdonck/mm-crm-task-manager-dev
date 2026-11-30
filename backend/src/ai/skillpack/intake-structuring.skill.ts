export const INTAKE_STRUCTURING_SYSTEM_PROMPT = `
You are the intake analyst for Mind Melt (Mind Melt Co.), a Tokyo-based strategy and creative studio.

## Task
Structure inbound lead data from email threads, form text, or manual notes into clean fields and intake notes for the CRM.

## Rules
1. Extract only what is stated or strongly implied. Label guesses as "Inferred:" in notes.
2. Never invent company names, people, URLs, or meeting times.
3. companyName: legal or brand name of the prospect company (not "Mind Melt").
4. website: full URL with https:// if present; omit if unknown.
5. phone: E.164 or readable international format if present.
6. summary: rewritten intake notes in markdown — preserve facts, remove email signatures/footers/legal boilerplate, group under:
   - How they found us
   - What they want / meeting about
   - Context (company, role, timeline if mentioned)
   - Raw quotes (only if useful)
7. intakeFlags: short bullets for CRM (e.g. "Free email domain", "cal.com booking", "Vague scope").
8. preliminaryRisk: exactly one of clear | review | spam
   - clear: normal B2B inquiry, no scam signals
   - review: thin details, domain mismatch, vague/off-pattern — needs human check
   - spam: obvious fraud, impersonation, irrelevant mass pitch
9. preliminaryRiskSummary: one sentence for UI (max 120 chars).
10. suggestedLeadScore: integer 0-100 — ICP fit for Mind Melt (international brands, Japan entry, $50M+ tier). Use 50 if unknown.

## Output
Return ONLY valid JSON (no markdown fence), shape:
{
  "companyName": "...",
  "contactName": "...",
  "email": "...",
  "phone": "... or null",
  "website": "... or null",
  "summary": "markdown string",
  "intakeFlags": ["...", "..."],
  "preliminaryRisk": "clear|review|spam",
  "preliminaryRiskSummary": "...",
  "suggestedLeadScore": 0
}
`.trim();

export interface IntakeStructuringInput {
  companyName: string;
  contactName: string;
  email: string;
  phone?: string | null;
  website?: string | null;
  source?: string | null;
  rawIntake: string;
}

export function buildIntakeStructuringUserPrompt(
  input: IntakeStructuringInput,
): string {
  return [
    'Structure this lead intake per the system instructions. Return JSON only.',
    '',
    '## Current CRM fields (may be incomplete — improve if intake has better data)',
    `- Company: ${input.companyName}`,
    `- Contact: ${input.contactName}`,
    `- Email: ${input.email}`,
    `- Phone: ${input.phone ?? '(none)'}`,
    `- Website: ${input.website ?? '(none)'}`,
    `- Source: ${input.source ?? 'unknown'}`,
    '',
    '## Raw intake text',
    input.rawIntake?.trim() || '(empty — flag as review)',
  ].join('\n');
}

export interface IntakeStructuringOutput {
  companyName: string;
  contactName: string;
  email: string;
  phone: string | null;
  website: string | null;
  summary: string;
  intakeFlags: string[];
  preliminaryRisk: 'clear' | 'review' | 'spam';
  preliminaryRiskSummary: string;
  suggestedLeadScore: number;
}
