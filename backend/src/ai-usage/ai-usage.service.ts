import { Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { estimateAiCostUsd, getAiPricingFromEnv } from '../ai/ai-pricing.util';
import { aiUsageContext } from '../ai/ai-usage-context';
import type { AiGenerateResult } from '../ai/ai-provider.interface';
import { AnthropicAdminService } from './anthropic-admin.service';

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

export type AiUsageSummaryResponse = {
  source: 'anthropic' | 'local';
  sourceNote: string | null;
  timezone: string;
  organizationCreditsUsd: number | null;
  spendLimitUsd: number | null;
  daily: AiUsagePeriodSummary;
  monthly: AiUsagePeriodSummary;
  last7Days: AiUsagePeriodSummary;
};

type AggregateRow = {
  input_tokens: bigint | number | null;
  output_tokens: bigint | number | null;
  cost_usd: Prisma.Decimal | number | null;
  request_count: bigint | number | null;
};

@Injectable()
export class AiUsageService {
  private readonly logger = new Logger(AiUsageService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly anthropicAdmin: AnthropicAdminService,
  ) {}

  async logGeneration(result: AiGenerateResult): Promise<void> {
    const pricing = getAiPricingFromEnv();
    const costUsd = estimateAiCostUsd(result.usage, pricing);
    const ctx = aiUsageContext.getStore();

    await this.prisma.aiUsageEvent.create({
      data: {
        aiJobId: ctx?.aiJobId,
        jobType: ctx?.jobType,
        entityId: ctx?.entityId,
        model: result.model,
        inputTokens: result.usage.inputTokens,
        outputTokens: result.usage.outputTokens,
        cacheReadTokens: result.usage.cacheReadTokens,
        cacheWriteTokens: result.usage.cacheWriteTokens,
        costUsd,
      },
    });
  }

  async getSummary(): Promise<AiUsageSummaryResponse> {
    const pricing = getAiPricingFromEnv();

    if (this.anthropicAdmin.isConfigured()) {
      try {
        return await this.getAnthropicSummary(pricing);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        this.logger.warn(`Anthropic Admin API failed, falling back to local logs: ${message}`);
        const local = await this.getLocalSummary(pricing);
        return {
          ...local,
          sourceNote: `Anthropic Admin API error — showing CRM estimates. ${message}`,
        };
      }
    }

    return this.getLocalSummary(pricing);
  }

  private async getAnthropicSummary(
    pricing: ReturnType<typeof getAiPricingFromEnv>,
  ): Promise<AiUsageSummaryResponse> {
    const now = new Date();
    const dailyBounds = getUtcPeriodBounds('day', now);
    const monthlyBounds = getUtcPeriodBounds('month', now);
    const last7Bounds = getUtcLast7DaysBounds(now);

    const { daily: dailyTotals, monthly: monthlyTotals, last7Days: last7Totals } =
      await this.anthropicAdmin.getDashboardTotals({
        daily: dailyBounds,
        monthly: monthlyBounds,
        last7Days: last7Bounds,
      });

    return {
      source: 'anthropic',
      sourceNote: null,
      timezone: 'UTC',
      organizationCreditsUsd: pricing.accountCreditUsd,
      spendLimitUsd: pricing.spendLimitUsd,
      daily: buildAnthropicPeriodSummary('day', dailyBounds, dailyTotals, null),
      monthly: buildAnthropicPeriodSummary(
        'month',
        monthlyBounds,
        monthlyTotals,
        pricing.spendLimitUsd,
      ),
      last7Days: buildAnthropicPeriodSummary('7d', last7Bounds, last7Totals, null),
    };
  }

  private async getLocalSummary(
    pricing: ReturnType<typeof getAiPricingFromEnv>,
  ): Promise<AiUsageSummaryResponse> {
    const now = new Date();
    const [daily, monthly, last7Days] = await Promise.all([
      this.summarizeLocalPeriod('day', now, pricing.timezone, null),
      this.summarizeLocalPeriod('month', now, pricing.timezone, pricing.spendLimitUsd),
      this.summarizeLocalPeriod('7d', now, pricing.timezone, null),
    ]);

    return {
      source: 'local',
      sourceNote: this.anthropicAdmin.isConfigured()
        ? null
        : 'Add ANTHROPIC_ADMIN_API_KEY to match the Anthropic console.',
      timezone: pricing.timezone,
      organizationCreditsUsd: pricing.accountCreditUsd,
      spendLimitUsd: pricing.spendLimitUsd,
      daily,
      monthly,
      last7Days,
    };
  }

  private async summarizeLocalPeriod(
    period: 'day' | 'month' | '7d',
    now: Date,
    timezone: string,
    budgetUsd: number | null,
  ): Promise<AiUsagePeriodSummary> {
    const { start, end } =
      period === '7d'
        ? getZonedLast7DaysBounds(now, timezone)
        : getZonedPeriodBounds(period, now, timezone);
    const row = await this.prisma.$queryRaw<AggregateRow[]>`
      SELECT
        COALESCE(SUM("inputTokens"), 0) AS input_tokens,
        COALESCE(SUM("outputTokens"), 0) AS output_tokens,
        COALESCE(SUM("costUsd"), 0) AS cost_usd,
        COUNT(*)::bigint AS request_count
      FROM "AiUsageEvent"
      WHERE "createdAt" >= ${start} AND "createdAt" < ${end}
    `;

    const agg = row[0];
    const inputTokens = Number(agg?.input_tokens ?? 0);
    const outputTokens = Number(agg?.output_tokens ?? 0);
    const costUsd = Number(agg?.cost_usd ?? 0);
    const requestCount = Number(agg?.request_count ?? 0);
    const remainingUsd =
      budgetUsd != null ? Math.max(0, budgetUsd - costUsd) : null;

    return {
      period,
      periodStart: start.toISOString(),
      periodEnd: end.toISOString(),
      inputTokens,
      outputTokens,
      totalTokens: inputTokens + outputTokens,
      costUsd: roundUsd(costUsd),
      requestCount,
      budgetUsd,
      remainingUsd: remainingUsd != null ? roundUsd(remainingUsd) : null,
    };
  }
}

function buildAnthropicPeriodSummary(
  period: 'day' | 'month' | '7d',
  bounds: { start: Date; end: Date },
  totals: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    costUsd: number;
  },
  budgetUsd: number | null,
): AiUsagePeriodSummary {
  const remainingUsd =
    budgetUsd != null ? Math.max(0, budgetUsd - totals.costUsd) : null;

  return {
    period,
    periodStart: bounds.start.toISOString(),
    periodEnd: bounds.end.toISOString(),
    inputTokens: totals.inputTokens,
    outputTokens: totals.outputTokens,
    totalTokens: totals.totalTokens,
    costUsd: roundUsd(totals.costUsd),
    requestCount: null,
    budgetUsd,
    remainingUsd: remainingUsd != null ? roundUsd(remainingUsd) : null,
  };
}

function roundUsd(value: number): number {
  return Math.round(value * 10000) / 10000;
}

function getUtcPeriodBounds(
  period: 'day' | 'month',
  now: Date,
): { start: Date; end: Date } {
  const start =
    period === 'day'
      ? utcMidnight(now)
      : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  return { start, end: now };
}

function getUtcLast7DaysBounds(now: Date): { start: Date; end: Date } {
  const start = utcMidnight(addUtcDays(now, -6));
  return { start, end: now };
}

function utcMidnight(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

function addUtcDays(date: Date, days: number): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + days),
  );
}

function getZonedLast7DaysBounds(now: Date, timezone: string): { start: Date; end: Date } {
  const todayStart = getZonedPeriodBounds('day', now, timezone).start;
  const start = new Date(todayStart.getTime() - 6 * 24 * 60 * 60 * 1000);
  return { start, end: now };
}

function getZonedPeriodBounds(
  period: 'day' | 'month',
  now: Date,
  timezone: string,
): { start: Date; end: Date } {
  const parts = getZonedParts(now, timezone);
  if (period === 'day') {
    const start = zonedDateTimeToUtc(
      parts.year,
      parts.month,
      parts.day,
      0,
      0,
      0,
      timezone,
    );
    const end = zonedDateTimeToUtc(
      parts.year,
      parts.month,
      parts.day + 1,
      0,
      0,
      0,
      timezone,
    );
    return { start, end };
  }

  const start = zonedDateTimeToUtc(parts.year, parts.month, 1, 0, 0, 0, timezone);
  const end =
    parts.month === 12
      ? zonedDateTimeToUtc(parts.year + 1, 1, 1, 0, 0, 0, timezone)
      : zonedDateTimeToUtc(parts.year, parts.month + 1, 1, 0, 0, 0, timezone);
  return { start, end };
}

function getZonedParts(date: Date, timezone: string) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);

  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
    second: get('second'),
  };
}

function zonedDateTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timezone: string,
): Date {
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second);
  const offset = getTimezoneOffsetMs(new Date(utcGuess), timezone);
  return new Date(utcGuess - offset);
}

function getTimezoneOffsetMs(date: Date, timezone: string): number {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = dtf.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);

  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  );
  return asUtc - date.getTime();
}
