import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  enableClientWatch,
  getClientIntelligenceTimeline,
  scanClient,
  setWatchEnabled,
} from '../../../api/intelligence';
import { WatchScheduleEditor } from '../../intelligence/WatchScheduleEditor';

function formatWhen(iso: string | null) {
  if (!iso) return 'never';
  return new Date(iso).toLocaleString();
}

export function ClientIntelligenceTab({ clientId }: { clientId: string }) {
  const queryClient = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ['intelligence-timeline', clientId],
    queryFn: () => getClientIntelligenceTimeline(clientId),
  });

  const watch = data?.watch;
  const watchActive = Boolean(watch?.enabled);
  const hasWatch = Boolean(watch);

  const invalidate = () => {
    queryClient.invalidateQueries({
      queryKey: ['intelligence-timeline', clientId],
    });
    queryClient.invalidateQueries({ queryKey: ['morning-brief'] });
    queryClient.invalidateQueries({ queryKey: ['intelligence-clients'] });
  };

  const watchMut = useMutation({
    mutationFn: () => enableClientWatch(clientId),
    onSuccess: invalidate,
  });

  const disableMut = useMutation({
    mutationFn: () => setWatchEnabled(watch!.id, false),
    onSuccess: invalidate,
  });

  const scanMut = useMutation({
    mutationFn: () => scanClient(clientId),
    onSuccess: invalidate,
  });

  const watchBusy = watchMut.isPending || disableMut.isPending;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-mm-text">Signal timeline</h2>
          <p className="mt-1 text-sm text-mm-muted">
            Business events detected for this company — opportunity, not noise.
          </p>
        </div>
        <div className="flex gap-2">
          {watchActive ? (
            <button
              type="button"
              onClick={() => {
                if (confirm('Stop daily scans for this company?')) {
                  disableMut.mutate();
                }
              }}
              disabled={watchBusy}
              className="rounded-lg border border-mm-border px-3 py-2 text-sm text-mm-muted hover:bg-mm-bg hover:text-mm-text disabled:opacity-50"
            >
              {disableMut.isPending ? 'Stopping…' : 'Stop daily scans'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => watchMut.mutate()}
              disabled={watchBusy}
              className="rounded-lg border border-mm-border px-3 py-2 text-sm text-mm-text hover:bg-mm-bg disabled:opacity-50"
            >
              {watchMut.isPending
                ? 'Enabling…'
                : hasWatch
                  ? 'Resume daily scans'
                  : 'Enable watch'}
            </button>
          )}
          <button
            type="button"
            onClick={() => scanMut.mutate()}
            disabled={scanMut.isPending}
            className="rounded-lg bg-mm-text px-3 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            {scanMut.isPending ? 'Scanning…' : 'Scan now'}
          </button>
        </div>
      </div>

      {watchActive && watch && (
        <>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
            <p className="font-medium">Company watch enabled</p>
            <p className="mt-1 text-emerald-900/80">
              {watch.scheduleLabel}
              {watch.nextRunAt && (
                <>
                  {' '}
                  · next scan {formatWhen(watch.nextRunAt)}
                </>
              )}
              {watch.lastScannedAt && (
                <> · last scan {formatWhen(watch.lastScannedAt)}</>
              )}
              {watch.hasBaseline ? ' · baseline saved' : ' · run Scan now to baseline'}
            </p>
          </div>
          <WatchScheduleEditor
            watch={watch}
            onSaved={() =>
              queryClient.invalidateQueries({
                queryKey: ['intelligence-timeline', clientId],
              })
            }
          />
        </>
      )}

      {hasWatch && !watchActive && (
        <div className="rounded-xl border border-mm-border bg-mm-bg px-4 py-3 text-sm text-mm-muted">
          <p className="font-medium text-mm-text">Daily scans paused</p>
          <p className="mt-1">
            This company is not included in the morning cron. Use Resume daily
            scans or Scan now for a one-off check.
          </p>
        </div>
      )}

      {watchMut.isError && (
        <p className="text-sm text-red-600">
          Could not enable watch. You may need write access on clients.
        </p>
      )}
      {disableMut.isError && (
        <p className="text-sm text-red-600">Could not stop daily scans.</p>
      )}

      {scanMut.isSuccess && (
        <p className="text-sm text-mm-muted">
          {scanMut.data.websiteMissing
            ? 'Scan skipped — add a website URL on this client profile first.'
            : scanMut.data.baselined
              ? 'Baseline saved. No alerts on the first scan; future changes will surface as signals.'
              : `Scan complete — ${scanMut.data.eventsFound} raw events, ${scanMut.data.surfaced} surfaced.`}
        </p>
      )}
      {scanMut.isError && (
        <p className="text-sm text-red-600">
          Scan failed. Check website URL and backend logs.
        </p>
      )}

      {data?.narrative && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          {data.narrative}
        </div>
      )}

      {isLoading && <p className="text-mm-muted">Loading signals…</p>}
      {error && <p className="text-red-600">Failed to load timeline.</p>}

      {data && data.events.length === 0 && (
        <p className="text-sm text-mm-muted">
          {watchActive
            ? watch?.hasBaseline
              ? 'No change signals yet. The next scan will compare against your saved baseline.'
              : 'No signals yet. Run Scan now to baseline the website (first scan does not alert).'
            : hasWatch
              ? 'Daily scans are off. Resume watch or run Scan now manually.'
              : 'Enable watch, then run a scan to start monitoring this company.'}
        </p>
      )}

      <ol className="relative space-y-0 border-l border-mm-border pl-6">
        {data?.events.map((e) => (
          <li key={e.id} className="relative pb-8">
            <span className="absolute -left-[1.6rem] top-1.5 h-2.5 w-2.5 rounded-full bg-mm-text" />
            <p className="text-xs text-mm-muted">
              {new Date(e.detectedAt).toLocaleDateString(undefined, {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              })}{' '}
              · {e.type.replace(/_/g, ' ')}
            </p>
            <p className="mt-1 font-medium text-mm-text">{e.title}</p>
            <p className="mt-1 text-sm text-mm-muted">{e.summary}</p>
            {e.insight && (
              <div className="mt-2 rounded-lg bg-mm-bg p-3 text-sm">
                <p className="text-mm-text">{e.insight.whyItMatters}</p>
                <p className="mt-1 text-mm-muted">
                  → {e.insight.suggestedAction}
                </p>
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
