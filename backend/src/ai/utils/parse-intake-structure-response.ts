import { parseAiJson } from './parse-ai-json';
import type { IntakeStructuringOutput } from '../skillpack/intake-structuring.skill';

function clampScore(n: unknown): number {
  const v = typeof n === 'number' ? n : Number(n);
  if (!Number.isFinite(v)) return 50;
  return Math.min(100, Math.max(0, Math.round(v)));
}

function normalizeRisk(
  raw: unknown,
): IntakeStructuringOutput['preliminaryRisk'] {
  const s = String(raw ?? 'review').toLowerCase();
  if (s === 'clear' || s === 'ok' || s === 'none') return 'clear';
  if (s === 'spam' || s === 'fraud') return 'spam';
  return 'review';
}

export function parseIntakeStructureResponse(
  raw: string,
): IntakeStructuringOutput {
  const parsed = parseAiJson<Partial<IntakeStructuringOutput>>(raw);
  if (!parsed.companyName?.trim() || !parsed.contactName?.trim()) {
    throw new Error('Intake structure missing company or contact');
  }
  return {
    companyName: parsed.companyName.trim(),
    contactName: parsed.contactName.trim(),
    email: (parsed.email ?? '').trim(),
    phone: parsed.phone?.trim() || null,
    website: parsed.website?.trim() || null,
    summary: parsed.summary?.trim() ?? '',
    intakeFlags: Array.isArray(parsed.intakeFlags)
      ? parsed.intakeFlags.map(String)
      : [],
    preliminaryRisk: normalizeRisk(parsed.preliminaryRisk),
    preliminaryRiskSummary:
      parsed.preliminaryRiskSummary?.trim() ||
      'Intake structured — review flags.',
    suggestedLeadScore: clampScore(parsed.suggestedLeadScore),
  };
}
