import { Injectable, Logger } from '@nestjs/common';

type UsageResult = {
  uncached_input_tokens?: number;
  output_tokens?: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
  input_tokens?: number;
};

type UsageBucket = {
  starting_at: string;
  ending_at: string;
  results: UsageResult[];
};

type UsageReportResponse = {
  data: UsageBucket[];
  has_more: boolean;
  next_page?: string;
};

type CostResult = {
  amount: string;
  currency: string;
  cost_type?: string;
};

type CostBucket = {
  starting_at: string;
  ending_at: string;
  results: CostResult[];
};

type CostReportResponse = {
  data: CostBucket[];
  has_more: boolean;
  next_page?: string;
};

export type AnthropicUsageTotals = {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  totalTokens: number;
  costUsd: number;
};

type PeriodBounds = { start: Date; end: Date };

type DashboardPeriods = {
  daily: PeriodBounds;
  monthly: PeriodBounds;
  last7Days: PeriodBounds;
};

type BucketsCache<T> = {
  expiresAt: number;
  buckets: T[];
};

class RateLimitError extends Error {
  constructor() {
    super('Anthropic Admin API rate limited');
    this.name = 'RateLimitError';
  }
}

@Injectable()
export class AnthropicAdminService {
  private readonly logger = new Logger(AnthropicAdminService.name);
  private readonly costCacheTtlMs = 15 * 60 * 1000;
  private readonly rateLimitCooldownMs = 15 * 60 * 1000;
  private costBucketsCache: BucketsCache<CostBucket> | null = null;
  private costBucketsInflight: Promise<CostBucket[]> | null = null;
  private costFetchBlockedUntil = 0;

  isConfigured(): boolean {
    return Boolean(process.env.ANTHROPIC_ADMIN_API_KEY?.trim());
  }

  async getDashboardTotals(
    periods: DashboardPeriods,
  ): Promise<{
    daily: AnthropicUsageTotals;
    monthly: AnthropicUsageTotals;
    last7Days: AnthropicUsageTotals;
  }> {
    const usageStart = utcMidnight(
      minDate(periods.daily.start, periods.monthly.start, periods.last7Days.start),
    );
    const usageEnd = maxDate(
      periods.daily.end,
      periods.monthly.end,
      periods.last7Days.end,
    );
    const usageRange = normalizeUsageRange(usageStart, usageEnd);

    const [usageBuckets, costBuckets] = await Promise.all([
      this.fetchUsageBuckets(usageRange.start, usageRange.end),
      this.fetchCostBucketsCached(),
    ]);

    const build = (periodStart: Date): AnthropicUsageTotals => ({
      ...sumUsageBucketsForPeriod(usageBuckets, utcMidnight(periodStart)),
      costUsd: sumCostBuckets(costBuckets, utcMidnight(periodStart)),
    });

    return {
      daily: build(periods.daily.start),
      monthly: build(periods.monthly.start),
      last7Days: build(periods.last7Days.start),
    };
  }

  private async fetchUsageBuckets(start: Date, end: Date): Promise<UsageBucket[]> {
    return this.fetchAllPages<UsageReportResponse>(
      '/organizations/usage_report/messages',
      {
        starting_at: toRfc3339(start),
        ending_at: toRfc3339(end),
        bucket_width: '1d',
        limit: '31',
      },
    );
  }

  private async fetchCostBucketsCached(): Promise<CostBucket[]> {
    const now = Date.now();

    if (this.costBucketsCache && this.costBucketsCache.expiresAt > now) {
      return this.costBucketsCache.buckets;
    }

    if (now < this.costFetchBlockedUntil) {
      return this.costBucketsCache?.buckets ?? [];
    }

    if (this.costBucketsInflight) {
      return this.costBucketsInflight;
    }

    this.costBucketsInflight = this.fetchCostBucketsFromApi()
      .then((buckets) => {
        this.costBucketsCache = {
          buckets,
          expiresAt: Date.now() + this.costCacheTtlMs,
        };
        return buckets;
      })
      .catch((err) => {
        if (err instanceof RateLimitError) {
          this.costFetchBlockedUntil = Date.now() + this.rateLimitCooldownMs;
          this.logger.warn(
            `Cost report rate limited — skipping refresh for ${this.rateLimitCooldownMs / 60_000}m`,
          );
        } else {
          const msg = err instanceof Error ? err.message : String(err);
          this.logger.warn(`Cost report unavailable: ${msg}`);
        }

        if (this.costBucketsCache) {
          return this.costBucketsCache.buckets;
        }
        return [];
      })
      .finally(() => {
        this.costBucketsInflight = null;
      });

    return this.costBucketsInflight;
  }

  private async fetchCostBucketsFromApi(): Promise<CostBucket[]> {
    const range = normalizeCostFetchRange();

    return this.fetchAllPages<CostReportResponse>(
      '/organizations/cost_report',
      {
        starting_at: toRfc3339(range.start),
        ending_at: toRfc3339(range.end),
        bucket_width: '1d',
        limit: '31',
      },
    );
  }

  private async fetchAllPages<T extends { data: unknown[]; has_more: boolean; next_page?: string }>(
    path: string,
    params: Record<string, string>,
  ): Promise<T['data'] extends (infer U)[] ? U[] : never> {
    const items: unknown[] = [];
    let page: string | undefined;

    for (let i = 0; i < 20; i++) {
      const query = page ? { ...params, page } : params;
      const response = await this.adminGet<T>(path, query);
      items.push(...response.data);
      if (!response.has_more || !response.next_page) break;
      page = response.next_page;
    }

    return items as never;
  }

  private async adminGet<T>(path: string, params: Record<string, string>): Promise<T> {
    const apiKey = process.env.ANTHROPIC_ADMIN_API_KEY?.trim();
    if (!apiKey) {
      throw new Error('ANTHROPIC_ADMIN_API_KEY is not configured');
    }

    const url = new URL(`https://api.anthropic.com/v1${path}`);
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }

    const res = await fetch(url, {
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
    });

    if (!res.ok) {
      const body = await res.text();

      if (res.status === 429) {
        throw new RateLimitError();
      }

      this.logger.error(`Anthropic Admin API ${path} failed: ${res.status} ${body}`);
      throw new Error(`Anthropic Admin API error (${res.status})`);
    }

    return (await res.json()) as T;
  }
}

function sumCostBuckets(buckets: CostBucket[], periodStart: Date): number {
  let cents = 0;
  for (const bucket of buckets) {
    const bucketDay = utcMidnight(new Date(bucket.starting_at));
    if (bucketDay.getTime() < periodStart.getTime()) continue;

    for (const row of bucket.results ?? []) {
      cents += parseCostCents(row.amount);
    }
  }
  return cents / 100;
}

function sumUsageBucketsForPeriod(buckets: UsageBucket[], periodStart: Date) {
  let inputTokens = 0;
  let outputTokens = 0;
  let cacheReadTokens = 0;
  let cacheWriteTokens = 0;

  for (const bucket of buckets) {
    const bucketDay = utcMidnight(new Date(bucket.starting_at));
    if (bucketDay.getTime() < periodStart.getTime()) continue;

    for (const row of bucket.results ?? []) {
      if (row.uncached_input_tokens != null || row.input_tokens != null) {
        inputTokens += row.uncached_input_tokens ?? row.input_tokens ?? 0;
      }
      outputTokens += row.output_tokens ?? 0;
      cacheReadTokens += row.cache_read_input_tokens ?? 0;
      cacheWriteTokens += row.cache_creation_input_tokens ?? 0;
    }
  }

  return {
    inputTokens: inputTokens + cacheReadTokens + cacheWriteTokens,
    outputTokens,
    cacheReadTokens,
    cacheWriteTokens,
    totalTokens:
      inputTokens + outputTokens + cacheReadTokens + cacheWriteTokens,
  };
}

/** Usage API accepts partial-day ending_at (capped to now). */
function normalizeUsageRange(start: Date, end: Date): { start: Date; end: Date } {
  const safeStart = utcMidnight(start);
  let safeEnd = new Date(end);
  const now = new Date();
  if (safeEnd.getTime() > now.getTime()) safeEnd = now;
  if (safeEnd.getTime() <= safeStart.getTime()) {
    safeEnd = new Date(safeStart.getTime() + 60_000);
  }
  return { start: safeStart, end: safeEnd };
}

/** Single cost fetch window: last 31 UTC days through today midnight. */
function normalizeCostFetchRange(): { start: Date; end: Date } {
  const safeEnd = utcMidnight(new Date());
  const safeStart = utcMidnight(addUtcDays(safeEnd, -31));
  return { start: safeStart, end: safeEnd };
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

function minDate(...dates: Date[]): Date {
  return new Date(Math.min(...dates.map((d) => d.getTime())));
}

function maxDate(...dates: Date[]): Date {
  return new Date(Math.max(...dates.map((d) => d.getTime())));
}

function toRfc3339(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

function parseCostCents(amount: string | undefined): number {
  if (!amount) return 0;
  const n = Number(amount);
  return Number.isFinite(n) ? n : 0;
}
