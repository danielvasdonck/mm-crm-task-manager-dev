export type AiUsagePeriodSummary = {
  period: 'day' | 'month' | '7d';
  periodStart: string;
  periodEnd: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  costUsd: number;
  requestCount: number | null;
  budgetUsd: number | null;
  remainingUsd: number | null;
};

export type AiUsageSummary = {
  source: 'anthropic' | 'local';
  sourceNote: string | null;
  timezone: string;
  organizationCreditsUsd: number | null;
  spendLimitUsd: number | null;
  daily: AiUsagePeriodSummary;
  monthly: AiUsagePeriodSummary;
  last7Days: AiUsagePeriodSummary;
};
