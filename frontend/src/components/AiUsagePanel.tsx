import { useQuery } from '@tanstack/react-query';
import { getAiUsageSummary } from '../api/ai-usage';
import type { AiUsageSummary } from '../types/ai-usage';

function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return n.toLocaleString();
}

function formatUsd(n: number): string {
  return n.toLocaleString(undefined, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
}

function formatLimit(n: number): string {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(0)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
  return formatUsd(n);
}

function StatCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="rounded-xl border border-mm-border bg-mm-surface p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-mm-muted">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-mm-text">{value}</p>
      {sub && <p className="mt-1 text-xs text-mm-muted">{sub}</p>}
    </div>
  );
}

function UsageCards({ data, isOfficial }: { data: AiUsageSummary; isOfficial: boolean }) {
  const spendLimit = data.spendLimitUsd ?? data.monthly.budgetUsd;
  const spendUsedPct =
    spendLimit && spendLimit > 0
      ? Math.min(100, Math.round((data.monthly.costUsd / spendLimit) * 100))
      : null;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Organization credits"
          value={
            data.organizationCreditsUsd != null
              ? formatUsd(data.organizationCreditsUsd)
              : '—'
          }
          sub={
            data.organizationCreditsUsd != null
              ? 'From AI_ACCOUNT_CREDIT_USD — sync from Anthropic console'
              : 'Add AI_ACCOUNT_CREDIT_USD to .env (no balance API yet)'
          }
        />
        <StatCard
          label="Spend this month"
          value={formatUsd(data.monthly.costUsd)}
          sub={
            spendLimit
              ? `${formatLimit(spendLimit)} limit${spendUsedPct != null ? ` · ${spendUsedPct}% used` : ''}`
              : isOfficial
                ? 'Official billed amount'
                : 'Estimated from CRM logs'
          }
        />
        <StatCard
          label="Token volume"
          value={formatTokens(data.last7Days.totalTokens)}
          sub="Last 7 days · all API keys"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          label="Today (UTC)"
          value={formatTokens(data.daily.totalTokens)}
          sub={`${formatUsd(data.daily.costUsd)} ${isOfficial ? 'billed' : 'estimated'} · ${formatTokens(data.daily.inputTokens)} in · ${formatTokens(data.daily.outputTokens)} out`}
        />
        <StatCard
          label="This month tokens"
          value={formatTokens(data.monthly.totalTokens)}
          sub={`${formatTokens(data.monthly.inputTokens)} in · ${formatTokens(data.monthly.outputTokens)} out${data.daily.requestCount != null ? ` · ${data.daily.requestCount} CRM jobs today` : ''}`}
        />
      </div>
    </>
  );
}

export function AiUsagePanel() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['ai-usage-summary'],
    queryFn: getAiUsageSummary,
    staleTime: 5 * 60_000,
    refetchInterval: 5 * 60_000,
  });

  const isOfficial = data?.source === 'anthropic';

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-mm-text">AI usage</h2>
        <p className="mt-1 text-sm text-mm-muted">
          {isOfficial
            ? 'Synced from Anthropic (UTC, ~1–2h billing lag)'
            : 'CRM estimates — add ANTHROPIC_ADMIN_API_KEY for official data'}
        </p>
        {data?.sourceNote && (
          <p className="mt-1 text-xs text-amber-700">{data.sourceNote}</p>
        )}
      </div>

      {isLoading && <p className="text-sm text-mm-muted">Loading usage…</p>}
      {isError && <p className="text-sm text-red-600">Could not load AI usage.</p>}
      {data && <UsageCards data={data} isOfficial={isOfficial} />}
    </section>
  );
}
