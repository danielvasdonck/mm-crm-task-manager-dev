import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  acknowledgeInsight,
  actOnInsight,
  dismissInsight,
  enableClientWatch,
  getIntelligenceClients,
  getMorningBrief,
  setWatchEnabled,
  type ActiveWatch,
  type IntelligenceClient,
  type MorningBriefItem,
} from '../api/intelligence';
import { WatchScheduleEditor } from '../components/intelligence/WatchScheduleEditor';

function entityHref(item: MorningBriefItem) {
  if (!item.entity) return '/';
  return item.entity.kind === 'lead'
    ? `/leads/${item.entity.id}`
    : `/clients/${item.entity.id}`;
}

function stars(n: number) {
  return '★'.repeat(Math.min(5, Math.max(1, n))) + '☆'.repeat(Math.max(0, 5 - n));
}

function InsightCard({ item }: { item: MorningBriefItem }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['morning-brief'] });
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
  };

  const actMut = useMutation({
    mutationFn: async () => {
      const result = await actOnInsight(item.insightId);
      return result;
    },
    onSuccess: (result) => {
      invalidate();
      if (result.nextHref) navigate(result.nextHref);
      else navigate(entityHref(item));
    },
  });

  const ackMut = useMutation({
    mutationFn: () => acknowledgeInsight(item.insightId),
    onSuccess: invalidate,
  });

  const dismissMut = useMutation({
    mutationFn: () => dismissInsight(item.insightId),
    onSuccess: invalidate,
  });

  const pending =
    actMut.isPending || ackMut.isPending || dismissMut.isPending;

  return (
    <article className="rounded-xl border border-mm-border bg-mm-surface p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-mm-muted">
            {item.entity?.kind ?? 'company'} · {item.eventType.replace(/_/g, ' ')}
          </p>
          <h2 className="text-lg font-semibold text-mm-text">
            <Link to={entityHref(item)} className="hover:underline">
              {item.companyName}
            </Link>
          </h2>
          <p className="mt-1 text-sm font-medium text-mm-text">{item.title}</p>
        </div>
        <div className="text-right text-xs text-mm-muted">
          <p>Importance {stars(item.importance)}</p>
          <p>
            {item.severity} · {item.urgency.replace(/_/g, ' ')} · impact{' '}
            {item.businessImpact}
          </p>
          <p>{Math.round(item.judgmentConfidence * 100)}% confidence</p>
        </div>
      </div>

      <div className="mt-4 space-y-3 text-sm">
        <div>
          <p className="text-xs font-medium uppercase text-mm-muted">
            Why it matters
          </p>
          <p className="mt-1 text-mm-text">{item.whyItMatters}</p>
        </div>
        <div>
          <p className="text-xs font-medium uppercase text-mm-muted">
            Recommended action
          </p>
          <p className="mt-1 text-mm-text">{item.suggestedAction}</p>
        </div>
        {item.aiSummary && item.aiSummary !== item.whyItMatters && (
          <p className="text-mm-muted">{item.aiSummary}</p>
        )}
        {item.sourceUrl && (
          <a
            href={item.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-block text-xs text-mm-muted underline"
          >
            Source
          </a>
        )}
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => actMut.mutate()}
          className="rounded-lg bg-mm-text px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
        >
          Act
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => ackMut.mutate()}
          className="rounded-lg border border-mm-border px-4 py-2 text-sm font-medium text-mm-text hover:bg-mm-bg disabled:opacity-50"
        >
          Acknowledge
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => dismissMut.mutate()}
          className="rounded-lg border border-mm-border px-4 py-2 text-sm font-medium text-mm-muted hover:bg-mm-bg disabled:opacity-50"
        >
          Dismiss
        </button>
        <Link
          to={entityHref(item)}
          className="rounded-lg border border-mm-border px-4 py-2 text-sm font-medium text-mm-text hover:bg-mm-bg"
        >
          Open
        </Link>
      </div>
    </article>
  );
}

function ActiveWatchRow({ watch }: { watch: ActiveWatch }) {
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['morning-brief'] });
    queryClient.invalidateQueries({ queryKey: ['intelligence-clients'] });
    if (watch.entity?.kind === 'client') {
      queryClient.invalidateQueries({
        queryKey: ['intelligence-timeline', watch.entity.id],
      });
    }
  };

  const disableMut = useMutation({
    mutationFn: () => setWatchEnabled(watch.id, false),
    onSuccess: invalidate,
  });

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
      <div>
        {watch.entity ? (
          <Link
            to={
              watch.entity.kind === 'client'
                ? `/clients/${watch.entity.id}?tab=intelligence`
                : `/leads/${watch.entity.id}`
            }
            className="font-medium text-mm-text hover:underline"
          >
            {watch.companyName}
          </Link>
        ) : (
          <p className="font-medium text-mm-text">{watch.companyName}</p>
        )}
        <p className="text-xs text-mm-muted">
          {watch.scheduleLabel}
          {watch.lastScannedAt && (
            <>
              {' '}
              · last scan {new Date(watch.lastScannedAt).toLocaleString()}
            </>
          )}
          {!watch.website ? ' · no website URL' : ''}
        </p>
      </div>
      <div className="flex items-center gap-3">
        {watch.entity?.kind === 'client' && (
          <Link
            to={`/clients/${watch.entity.id}?tab=intelligence`}
            className="text-xs font-medium text-mm-muted hover:text-mm-text"
          >
            Scan →
          </Link>
        )}
        <button
          type="button"
          disabled={disableMut.isPending}
          onClick={() => {
            if (
              confirm(
                `Stop daily scans for ${watch.companyName}? Manual scans will still work.`,
              )
            ) {
              disableMut.mutate();
            }
          }}
          className="text-xs font-medium text-mm-muted hover:text-red-600 disabled:opacity-50"
        >
          {disableMut.isPending ? 'Stopping…' : 'Stop'}
        </button>
      </div>
    </li>
  );
}

type ClientFilter = 'all' | 'watching' | 'not_watching';

function ClientWatchRow({ client }: { client: IntelligenceClient }) {
  const queryClient = useQueryClient();
  const watch = client.watch;
  const isActive = Boolean(watch?.enabled);
  const [editingSchedule, setEditingSchedule] = useState(false);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['morning-brief'] });
    queryClient.invalidateQueries({ queryKey: ['intelligence-clients'] });
    queryClient.invalidateQueries({
      queryKey: ['intelligence-timeline', client.id],
    });
  };

  const enableMut = useMutation({
    mutationFn: () => enableClientWatch(client.id),
    onSuccess: invalidate,
  });

  const disableMut = useMutation({
    mutationFn: () => setWatchEnabled(watch!.id, false),
    onSuccess: invalidate,
  });

  const busy = enableMut.isPending || disableMut.isPending;

  return (
    <>
      <tr className="border-b border-mm-border last:border-0">
        <td className="py-3 pr-4">
          <Link
            to={`/clients/${client.id}?tab=intelligence`}
            className="font-medium text-mm-text hover:underline"
          >
            {client.name}
          </Link>
          {!client.website && (
            <p className="text-xs text-amber-700">No website URL</p>
          )}
        </td>
        <td className="hidden py-3 pr-4 text-sm text-mm-muted sm:table-cell">
          {client.engagementStage.replace(/_/g, ' ')}
        </td>
        <td className="py-3 pr-4 text-sm text-mm-muted">
          {isActive && watch ? (
            <>
              <span className="text-emerald-700">{watch.scheduleLabel}</span>
              {watch.nextRunAt && (
                <p className="text-xs">
                  Next {new Date(watch.nextRunAt).toLocaleString()}
                </p>
              )}
            </>
          ) : watch ? (
            <span>Paused</span>
          ) : (
            <span>Not watched</span>
          )}
          {watch?.lastScannedAt && (
            <p className="text-xs">
              Last scan {new Date(watch.lastScannedAt).toLocaleDateString()}
            </p>
          )}
        </td>
        <td className="py-3 text-right">
          <div className="flex flex-wrap items-center justify-end gap-2">
            {isActive && watch && (
              <button
                type="button"
                onClick={() => setEditingSchedule((v) => !v)}
                className="text-sm text-mm-muted hover:text-mm-text"
              >
                {editingSchedule ? 'Hide' : 'Schedule'}
              </button>
            )}
            {isActive ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (confirm(`Stop daily scans for ${client.name}?`)) {
                    disableMut.mutate();
                  }
                }}
                className="text-sm text-mm-muted hover:text-red-600 disabled:opacity-50"
              >
                {disableMut.isPending ? 'Stopping…' : 'Stop'}
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => enableMut.mutate()}
                className="rounded-lg border border-mm-border px-3 py-1.5 text-sm font-medium text-mm-text hover:bg-mm-bg disabled:opacity-50"
              >
                {enableMut.isPending
                  ? 'Adding…'
                  : watch
                    ? 'Resume'
                    : 'Add to watch'}
              </button>
            )}
          </div>
        </td>
      </tr>
      {editingSchedule && isActive && watch && (
        <tr className="border-b border-mm-border bg-mm-bg/50">
          <td colSpan={4} className="px-4 py-3">
            <WatchScheduleEditor
              watch={watch}
              compact
              onSaved={() => {
                invalidate();
                setEditingSchedule(false);
              }}
            />
          </td>
        </tr>
      )}
    </>
  );
}

export default function MorningIntelligencePage() {
  const [clientFilter, setClientFilter] = useState<ClientFilter>('all');
  const [clientSearch, setClientSearch] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['morning-brief'],
    queryFn: getMorningBrief,
    refetchInterval: 60_000,
  });

  const clientsQuery = useQuery({
    queryKey: ['intelligence-clients'],
    queryFn: getIntelligenceClients,
  });

  const filteredClients = useMemo(() => {
    const list = clientsQuery.data ?? [];
    const q = clientSearch.trim().toLowerCase();
    return list.filter((c) => {
      if (clientFilter === 'watching' && !c.watch?.enabled) return false;
      if (clientFilter === 'not_watching' && c.watch?.enabled) return false;
      if (q && !c.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [clientsQuery.data, clientFilter, clientSearch]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-mm-text">
          Morning Intelligence
        </h1>
        <p className="mt-1 text-sm text-mm-muted">
          Business events ranked by opportunity — not a news feed.
        </p>
      </div>

      {isLoading && <p className="text-mm-muted">Loading briefing…</p>}
      {error && (
        <p className="text-red-600">Failed to load morning briefing.</p>
      )}

      {data && (
        <div className="rounded-xl border border-mm-border bg-mm-surface p-6">
          <p className="text-lg text-mm-text">{data.greeting}.</p>
          <p className="mt-2 text-sm text-mm-muted">
            Monitored companies generated{' '}
            <span className="font-medium text-mm-text">
              {data.totalEventsYesterday}
            </span>{' '}
            events. After filtering,{' '}
            <span className="font-medium text-mm-text">
              {data.requiringAttention}
            </span>{' '}
            require attention.
          </p>
          <p className="mt-1 text-sm text-mm-muted">
            <span className="font-medium text-mm-text">
              {data.activeWatches.length}
            </span>{' '}
            active {data.activeWatches.length === 1 ? 'watch' : 'watches'}.
          </p>
        </div>
      )}

      {data && data.activeWatches.length > 0 && (
        <div className="rounded-xl border border-mm-border bg-mm-surface p-6">
          <h2 className="text-sm font-semibold text-mm-text">Active watches</h2>
          <ul className="mt-3 divide-y divide-mm-border">
            {data.activeWatches.map((w) => (
              <ActiveWatchRow key={w.id} watch={w} />
            ))}
          </ul>
        </div>
      )}

      <div className="rounded-xl border border-mm-border bg-mm-surface p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-mm-text">Clients</h2>
            <p className="mt-1 text-sm text-mm-muted">
              Add clients to daily intelligence monitoring.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              placeholder="Search clients…"
              value={clientSearch}
              onChange={(e) => setClientSearch(e.target.value)}
              className="rounded-lg border border-mm-border bg-mm-bg px-3 py-1.5 text-sm text-mm-text outline-none focus:border-neutral-400"
            />
            {(
              [
                ['all', 'All'],
                ['watching', 'Watching'],
                ['not_watching', 'Not watching'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setClientFilter(id)}
                className={[
                  'rounded-lg px-3 py-1.5 text-sm',
                  clientFilter === id
                    ? 'bg-mm-text text-white'
                    : 'border border-mm-border text-mm-muted hover:bg-mm-bg',
                ].join(' ')}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {clientsQuery.isLoading && (
          <p className="mt-4 text-sm text-mm-muted">Loading clients…</p>
        )}
        {clientsQuery.isError && (
          <p className="mt-4 text-sm text-red-600">Failed to load clients.</p>
        )}

        {clientsQuery.data && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[32rem] text-left">
              <thead>
                <tr className="border-b border-mm-border text-xs font-medium uppercase tracking-wide text-mm-muted">
                  <th className="pb-2 pr-4">Client</th>
                  <th className="hidden pb-2 pr-4 sm:table-cell">Stage</th>
                  <th className="pb-2 pr-4">Schedule</th>
                  <th className="pb-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredClients.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-8 text-center text-sm text-mm-muted"
                    >
                      No clients match this filter.
                    </td>
                  </tr>
                ) : (
                  filteredClients.map((c) => (
                    <ClientWatchRow key={c.id} client={c} />
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {data && data.items.length === 0 && (
        <div className="rounded-xl border border-mm-border bg-mm-surface p-8 text-center">
          <p className="font-medium text-mm-text">All quiet</p>
          <p className="mt-1 text-sm text-mm-muted">
            No high-priority opportunity signals in the last day. Watches above
            run daily; use Scan now on a client after enabling watch — the first
            scan baselines the site without creating alerts.
          </p>
        </div>
      )}

      <div className="space-y-4">
        {data?.items.map((item) => (
          <InsightCard key={item.insightId} item={item} />
        ))}
      </div>
    </div>
  );
}
