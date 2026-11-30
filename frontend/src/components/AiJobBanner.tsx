import { useAiJob } from '../contexts/AiJobContext';

export function AiJobBanner() {
  const { activeJob, clearJob, retryLast } = useAiJob();
  if (!activeJob) return null;

  const failed = activeJob.status === 'FAILED';

  return (
    <div
      role="status"
      className={`border-b px-6 py-2.5 text-sm ${
        failed
          ? 'border-red-200 bg-red-50 text-red-900'
          : 'border-blue-200 bg-blue-50 text-blue-900'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {!failed && (
            <span
              className="inline-block h-2 w-2 animate-pulse rounded-full bg-blue-500"
              aria-hidden
            />
          )}
          <span>
            {failed
              ? `AI failed: ${activeJob.label} — ${activeJob.error}`
              : `AI running: ${activeJob.label}…`}
          </span>
        </div>
        <div className="flex gap-2">
          {failed && retryLast && (
            <button
              type="button"
              onClick={() => {
                retryLast();
                clearJob();
              }}
              className="rounded border border-red-300 px-2.5 py-0.5 text-xs font-medium hover:bg-red-100"
            >
              Retry
            </button>
          )}
          <button
            type="button"
            onClick={clearJob}
            className="rounded border border-current/20 px-2.5 py-0.5 text-xs hover:bg-black/5"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
