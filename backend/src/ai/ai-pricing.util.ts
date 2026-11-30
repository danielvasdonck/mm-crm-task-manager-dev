export function estimateAiCostUsd(
  usage: {
    inputTokens: number;
    outputTokens: number;
    cacheReadTokens: number;
    cacheWriteTokens: number;
  },
  rates: {
    inputPerMTok: number;
    outputPerMTok: number;
    cacheReadPerMTok?: number;
    cacheWritePerMTok?: number;
  },
): number {
  const cacheReadRate = rates.cacheReadPerMTok ?? rates.inputPerMTok * 0.1;
  const cacheWriteRate = rates.cacheWritePerMTok ?? rates.inputPerMTok * 1.25;

  const inputCost = (usage.inputTokens / 1_000_000) * rates.inputPerMTok;
  const outputCost = (usage.outputTokens / 1_000_000) * rates.outputPerMTok;
  const cacheReadCost = (usage.cacheReadTokens / 1_000_000) * cacheReadRate;
  const cacheWriteCost = (usage.cacheWriteTokens / 1_000_000) * cacheWriteRate;

  return inputCost + outputCost + cacheReadCost + cacheWriteCost;
}

export function getAiPricingFromEnv(env: NodeJS.ProcessEnv = process.env) {
  return {
    inputPerMTok: Number(env.AI_INPUT_PRICE_PER_MTOK ?? 3),
    outputPerMTok: Number(env.AI_OUTPUT_PRICE_PER_MTOK ?? 15),
    cacheReadPerMTok: env.AI_CACHE_READ_PRICE_PER_MTOK
      ? Number(env.AI_CACHE_READ_PRICE_PER_MTOK)
      : undefined,
    cacheWritePerMTok: env.AI_CACHE_WRITE_PRICE_PER_MTOK
      ? Number(env.AI_CACHE_WRITE_PRICE_PER_MTOK)
      : undefined,
    monthlyBudgetUsd: env.AI_MONTHLY_BUDGET_USD
      ? Number(env.AI_MONTHLY_BUDGET_USD)
      : null,
    accountCreditUsd: env.AI_ACCOUNT_CREDIT_USD
      ? Number(env.AI_ACCOUNT_CREDIT_USD)
      : null,
    spendLimitUsd: env.AI_SPEND_LIMIT_USD
      ? Number(env.AI_SPEND_LIMIT_USD)
      : null,
    timezone: env.AI_USAGE_TIMEZONE ?? 'Asia/Tokyo',
  };
}
