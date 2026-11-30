import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  getLeadFunnel,
  getPipelineByStage,
  getRepPerformance,
  getSalesForecast,
  getSalesSummary,
  getWonTrend,
  upsertSalesTarget,
} from '../api/sales';
import { useAuth } from '../contexts/AuthContext';
import { DEAL_STAGE_LABELS, type DealStage } from '../types/deal';
import { formatDealCurrency } from '../utils/deal-format';
import { invalidateSalesQueries } from '../utils/sales-queries';

function KpiCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-mm-border bg-mm-surface p-5">
      <p className="text-2xl font-semibold tabular-nums text-mm-text">{value}</p>
      <p className="mt-1 text-sm font-medium text-mm-text">{label}</p>
      {hint && <p className="mt-0.5 text-xs text-mm-muted">{hint}</p>}
    </div>
  );
}

function BarChart({
  items,
  maxValue,
  format,
}: {
  items: { label: string; value: number; sub?: string }[];
  maxValue: number;
  format: (n: number) => string;
}) {
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.label}>
          <div className="mb-1 flex justify-between text-sm">
            <span className="text-mm-text">{item.label}</span>
            <span className="text-mm-muted">
              {format(item.value)}
              {item.sub ? ` · ${item.sub}` : ''}
            </span>
          </div>
          <div className="h-2 rounded-full bg-mm-bg">
            <div
              className="h-2 rounded-full bg-mm-text"
              style={{
                width: maxValue > 0 ? `${(item.value / maxValue) * 100}%` : '0%',
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function currentQuarterInfo() {
  const now = new Date();
  const year = now.getFullYear();
  const quarter = Math.floor(now.getMonth() / 3) + 1;
  return { year, quarter };
}

export default function SalesPage() {
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const { year: defaultYear, quarter: defaultQuarter } = currentQuarterInfo();

  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [targetYear, setTargetYear] = useState(String(defaultYear));
  const [targetQuarter, setTargetQuarter] = useState(String(defaultQuarter));
  const [targetAmount, setTargetAmount] = useState('');

  const rangeParams =
    from || to ? { from: from || undefined, to: to || undefined } : undefined;

  const { data: summary } = useQuery({
    queryKey: ['sales-summary', from, to],
    queryFn: () => getSalesSummary(rangeParams),
    enabled: can('sales:read'),
  });

  const { data: forecast = [] } = useQuery({
    queryKey: ['sales-forecast'],
    queryFn: () => getSalesForecast(6),
    enabled: can('sales:read'),
  });

  const { data: reps = [] } = useQuery({
    queryKey: ['sales-performance', from, to],
    queryFn: () => getRepPerformance(rangeParams),
    enabled: can('sales:read'),
  });

  const { data: byStage = [] } = useQuery({
    queryKey: ['sales-pipeline-stage'],
    queryFn: getPipelineByStage,
    enabled: can('sales:read'),
  });

  const { data: wonTrend = [] } = useQuery({
    queryKey: ['sales-won-trend'],
    queryFn: () => getWonTrend(12),
    enabled: can('sales:read'),
  });

  const { data: funnel } = useQuery({
    queryKey: ['sales-lead-funnel'],
    queryFn: getLeadFunnel,
    enabled: can('leads:read'),
  });

  const targetMutation = useMutation({
    mutationFn: () =>
      upsertSalesTarget({
        year: Number(targetYear),
        quarter: Number(targetQuarter),
        amount: Number(targetAmount),
      }),
    onSuccess: () => {
      invalidateSalesQueries(queryClient);
      setTargetAmount('');
    },
  });

  function handleTargetSubmit(e: FormEvent) {
    e.preventDefault();
    targetMutation.mutate();
  }

  if (!can('sales:read')) {
    return <p className="text-sm text-red-600">You do not have access to sales analytics.</p>;
  }

  const fmt = (n: number) => formatDealCurrency(n);
  const maxForecast = Math.max(...forecast.map((f) => f.weighted), 1);
  const maxStage = Math.max(...byStage.filter((s) => s.isOpen).map((s) => s.value), 1);
  const maxTrend = Math.max(...wonTrend.map((t) => t.revenue), 1);

  const quarterProgress =
    summary?.quarterTarget && summary.quarterTarget > 0
      ? Math.round((summary.quarterWonRevenue / summary.quarterTarget) * 100)
      : null;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-mm-text">Sales</h1>
          <p className="mt-1 text-sm text-mm-muted">
            Performance, pipeline, and forecast
          </p>
        </div>
        <Link
          to="/deals"
          className="text-sm font-medium text-blue-700 hover:underline"
        >
          Open deals pipeline →
        </Link>
      </div>

      <div className="flex flex-wrap items-end gap-4 rounded-xl border border-mm-border bg-mm-surface p-4">
        <div>
          <label className="block text-xs font-medium text-mm-muted">From</label>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="mt-1 rounded-lg border border-mm-border px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-mm-muted">To</label>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="mt-1 rounded-lg border border-mm-border px-3 py-2 text-sm"
          />
        </div>
        {(from || to) && (
          <button
            type="button"
            onClick={() => {
              setFrom('');
              setTo('');
            }}
            className="rounded-lg border border-mm-border px-3 py-2 text-sm text-mm-text hover:bg-mm-bg"
          >
            Clear dates
          </button>
        )}
        <p className="text-xs text-mm-muted">
          Date filter applies to won/lost KPIs and rep performance
        </p>
      </div>

      {summary && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            label="Won revenue"
            value={fmt(summary.wonRevenue)}
            hint={from || to ? 'Filtered by close date' : 'All time'}
          />
          <KpiCard
            label="Weighted forecast"
            value={fmt(summary.weightedPipeline)}
            hint="Open pipeline × win probability"
          />
          <KpiCard
            label="Open pipeline"
            value={fmt(summary.pipelineTotal)}
            hint={`${summary.openDealCount} deals`}
          />
          <KpiCard
            label="Win rate"
            value={
              summary.winRate != null
                ? `${Math.round(summary.winRate * 100)}%`
                : '—'
            }
            hint={`${summary.wonCount} won · ${summary.lostCount} lost`}
          />
        </div>
      )}

      {(summary?.quarterTarget != null || can('sales:manage_targets')) && (
        <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
          <h2 className="text-lg font-semibold text-mm-text">Quarter target</h2>

          {summary?.quarterTarget != null ? (
            <div className="mt-3">
              <p className="text-sm text-mm-muted">
                Q{defaultQuarter} {defaultYear} target {fmt(summary.quarterTarget)} · Won this
                quarter {fmt(summary.quarterWonRevenue)}
                {quarterProgress != null ? ` (${quarterProgress}%)` : ''}
              </p>
              <div className="mt-2 h-2 rounded-full bg-mm-bg">
                <div
                  className="h-2 rounded-full bg-mm-text"
                  style={{
                    width: `${Math.min(quarterProgress ?? 0, 100)}%`,
                  }}
                />
              </div>
            </div>
          ) : (
            <p className="mt-2 text-sm text-mm-muted">No target set for this quarter yet.</p>
          )}

          {can('sales:manage_targets') && (
            <form
              onSubmit={handleTargetSubmit}
              className="mt-4 flex flex-wrap items-end gap-3 border-t border-mm-border pt-4"
            >
              <div>
                <label className="block text-xs font-medium text-mm-muted">Year</label>
                <input
                  type="number"
                  min="2020"
                  max="2100"
                  value={targetYear}
                  onChange={(e) => setTargetYear(e.target.value)}
                  required
                  className="mt-1 w-24 rounded-lg border border-mm-border px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-mm-muted">Quarter</label>
                <select
                  value={targetQuarter}
                  onChange={(e) => setTargetQuarter(e.target.value)}
                  className="mt-1 rounded-lg border border-mm-border px-3 py-2 text-sm"
                >
                  <option value="1">Q1</option>
                  <option value="2">Q2</option>
                  <option value="3">Q3</option>
                  <option value="4">Q4</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-mm-muted">
                  Target amount (JPY)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  placeholder={summary?.quarterTarget ? String(summary.quarterTarget) : '5000000'}
                  value={targetAmount}
                  onChange={(e) => setTargetAmount(e.target.value)}
                  required
                  className="mt-1 w-40 rounded-lg border border-mm-border px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={targetMutation.isPending}
                className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
              >
                {targetMutation.isPending ? 'Saving…' : 'Save target'}
              </button>
              {targetMutation.isError && (
                <p className="text-sm text-red-600">Failed to save target.</p>
              )}
            </form>
          )}
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
          <h2 className="text-lg font-semibold text-mm-text">Forecast by month</h2>
          <p className="mt-1 text-sm text-mm-muted">Weighted expected revenue</p>
          <div className="mt-4">
            <BarChart
              items={forecast.map((f) => ({
                label: f.month,
                value: f.weighted,
                sub: `${f.count} deals`,
              }))}
              maxValue={maxForecast}
              format={fmt}
            />
          </div>
        </section>

        <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
          <h2 className="text-lg font-semibold text-mm-text">Won revenue trend</h2>
          <div className="mt-4">
            <BarChart
              items={wonTrend.map((t) => ({ label: t.month, value: t.revenue }))}
              maxValue={maxTrend}
              format={fmt}
            />
          </div>
        </section>
      </div>

      <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <h2 className="text-lg font-semibold text-mm-text">Pipeline by stage</h2>
        <div className="mt-4">
          <BarChart
            items={byStage
              .filter((s) => s.isOpen)
              .map((s) => ({
                label: DEAL_STAGE_LABELS[s.stage as DealStage] ?? s.stage,
                value: s.value,
                sub: `${s.count} deals`,
              }))}
            maxValue={maxStage}
            format={fmt}
          />
        </div>
      </section>

      {reps.length > 0 && (
        <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
          <h2 className="text-lg font-semibold text-mm-text">Rep performance</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="border-b border-mm-border text-left text-mm-muted">
                <tr>
                  <th className="px-3 py-2">Rep</th>
                  <th className="px-3 py-2">Won</th>
                  <th className="px-3 py-2">Pipeline</th>
                  <th className="px-3 py-2">Weighted</th>
                  <th className="px-3 py-2">Open deals</th>
                </tr>
              </thead>
              <tbody>
                {reps.map((row) => (
                  <tr key={row.user.id} className="border-b border-mm-border">
                    <td className="px-3 py-2 font-medium text-mm-text">
                      {row.user.name}
                    </td>
                    <td className="px-3 py-2">{fmt(row.wonRevenue)}</td>
                    <td className="px-3 py-2">{fmt(row.pipelineTotal)}</td>
                    <td className="px-3 py-2">{fmt(row.weightedPipeline)}</td>
                    <td className="px-3 py-2">{row.openDealCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {funnel && (
        <section className="rounded-xl border border-mm-border bg-mm-surface p-6">
          <h2 className="text-lg font-semibold text-mm-text">Lead funnel</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-4">
            {[
              { label: 'New leads', value: funnel.total },
              { label: 'In contact', value: funnel.contact },
              { label: 'Promoted', value: funnel.client },
              { label: 'Archived', value: funnel.archived },
            ].map((item) => (
              <div key={item.label} className="rounded-lg border border-mm-border bg-mm-bg p-4">
                <p className="text-2xl font-semibold text-mm-text">{item.value}</p>
                <p className="text-sm text-mm-muted">{item.label}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}