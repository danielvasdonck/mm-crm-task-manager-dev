import { ResearchRiskLevel } from '@prisma/client';

const CLEAR_PHRASES =
  /no significant|none identified|no material|no major qualification|appears legitimate|no red flags|low concern overall|nothing concerning/i;

const SCAM_PHRASES =
  /scam|fraudulent|impersonat|phishing|ponzi|money launder|advance[- ]fee|crypto scam|fake company/i;

const HIGH_PHRASES =
  /criminal|conviction|sanction|lawsuit|litigation|bankrupt|illegal|regulatory action|enforcement action|indicted/i;

const LOW_PHRASES =
  /minor concern|small concern|low risk|slight concern|worth noting/i;

export function normalizeRiskLevel(
  raw: string | undefined | null,
): ResearchRiskLevel | null {
  if (!raw?.trim()) return null;
  const upper = raw.trim().toUpperCase();
  if (upper === 'CLEAR' || upper === 'NONE' || upper === 'OK') return 'CLEAR';
  if (upper === 'LOW') return 'LOW';
  if (upper === 'ELEVATED' || upper === 'MEDIUM' || upper === 'MODERATE') {
    return 'ELEVATED';
  }
  if (upper === 'HIGH' || upper === 'SEVERE') return 'HIGH';
  if (upper === 'SCAM' || upper === 'SPAM' || upper === 'FRAUD') return 'SCAM';
  return null;
}

export function inferRiskLevelFromText(
  risks: string | null | undefined,
): ResearchRiskLevel {
  const text = risks?.trim() ?? '';
  if (!text) return 'CLEAR';
  if (SCAM_PHRASES.test(text)) return 'SCAM';
  if (HIGH_PHRASES.test(text)) return 'HIGH';
  if (CLEAR_PHRASES.test(text) && !SCAM_PHRASES.test(text) && !HIGH_PHRASES.test(text)) {
    return 'CLEAR';
  }
  if (LOW_PHRASES.test(text)) return 'LOW';
  return 'ELEVATED';
}

export function resolveResearchRisk(brief: {
  riskLevel?: ResearchRiskLevel | null;
  riskSummary?: string | null;
  risks?: string | null;
}): { level: ResearchRiskLevel; summary: string } {
  const level =
    brief.riskLevel ?? inferRiskLevelFromText(brief.risks);
  const summary =
    brief.riskSummary?.trim() ||
    (level === 'CLEAR'
      ? 'No significant qualification risks identified.'
      : brief.risks?.trim().split('\n')[0]?.slice(0, 200) ||
        'Review risks in the research dossier.');
  return { level, summary };
}
