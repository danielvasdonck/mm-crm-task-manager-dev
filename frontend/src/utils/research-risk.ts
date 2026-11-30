export type ResearchRiskLevel = 'CLEAR' | 'LOW' | 'ELEVATED' | 'HIGH' | 'SCAM';

export type ResearchRiskBrief = {
  riskLevel?: ResearchRiskLevel | null;
  riskSummary?: string | null;
  risks?: string | null;
};

const CLEAR_PHRASES =
  /no significant|none identified|no material|no major qualification|appears legitimate|no red flags|low concern overall|nothing concerning/i;

const SCAM_PHRASES =
  /scam|fraudulent|impersonat|phishing|ponzi|money launder|advance[- ]fee|crypto scam|fake company/i;

const HIGH_PHRASES =
  /criminal|conviction|sanction|lawsuit|litigation|bankrupt|illegal|regulatory action|enforcement action|indicted/i;

const LOW_PHRASES =
  /minor concern|small concern|low risk|slight concern|worth noting/i;

export function inferRiskLevel(risks: string | null | undefined): ResearchRiskLevel {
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

export function resolveResearchRisk(brief: ResearchRiskBrief | null | undefined): {
  level: ResearchRiskLevel;
  summary: string;
} | null {
  if (!brief) return null;
  const level = brief.riskLevel ?? inferRiskLevel(brief.risks);
  const summary =
    brief.riskSummary?.trim() ||
    (level === 'CLEAR'
      ? 'No significant qualification risks identified.'
      : brief.risks?.trim().split('\n')[0]?.slice(0, 200) ||
        'Review risks in the research dossier.');
  return { level, summary };
}

export const RISK_LEVEL_LABELS: Record<ResearchRiskLevel, string> = {
  CLEAR: 'Clear',
  LOW: 'Low risk',
  ELEVATED: 'Review flags',
  HIGH: 'High risk',
  SCAM: 'Scam / fraud',
};

export function isConcerningRisk(level: ResearchRiskLevel): boolean {
  return level === 'ELEVATED' || level === 'HIGH' || level === 'SCAM';
}

export function riskBannerStyles(level: ResearchRiskLevel): {
  container: string;
  icon: string;
  title: string;
} {
  switch (level) {
    case 'CLEAR':
      return {
        container: 'border-green-200 bg-green-50 text-green-900',
        icon: 'text-green-600',
        title: 'Qualification clear',
      };
    case 'LOW':
      return {
        container: 'border-amber-200 bg-amber-50 text-amber-900',
        icon: 'text-amber-600',
        title: 'Minor flags',
      };
    case 'ELEVATED':
      return {
        container: 'border-amber-300 bg-amber-50 text-amber-950',
        icon: 'text-amber-700',
        title: 'Review recommended',
      };
    case 'HIGH':
      return {
        container: 'border-red-300 bg-red-50 text-red-950',
        icon: 'text-red-600',
        title: 'High risk',
      };
    case 'SCAM':
      return {
        container: 'border-red-400 bg-red-100 text-red-950',
        icon: 'text-red-700',
        title: 'Scam / fraud risk',
      };
  }
}
