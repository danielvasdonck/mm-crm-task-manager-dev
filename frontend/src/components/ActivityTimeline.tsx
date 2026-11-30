import type { LeadActivity } from '../types/lead';

const TYPE_CONFIG: Record<
  string,
  { label: string; dot: string; badge: string }
> = {
  LEAD_RECEIVED: {
    label: 'Intake',
    dot: 'bg-violet-500',
    badge: 'bg-violet-100 text-violet-800',
  },
  RESEARCH_GENERATED: {
    label: 'AI research',
    dot: 'bg-blue-500',
    badge: 'bg-blue-100 text-blue-800',
  },
  DOCUMENT_GENERATED: {
    label: 'AI document',
    dot: 'bg-blue-500',
    badge: 'bg-blue-100 text-blue-800',
  },
  DOCUMENT_EDITED: {
    label: 'Edit',
    dot: 'bg-amber-500',
    badge: 'bg-amber-100 text-amber-800',
  },
  DOCUMENT_CREATED: {
    label: 'Document',
    dot: 'bg-stone-500',
    badge: 'bg-stone-100 text-stone-700',
  },
  DOCUMENT_PROMOTED: {
    label: 'Delivery',
    dot: 'bg-green-500',
    badge: 'bg-green-100 text-green-800',
  },
  ATTACHMENT_UPLOADED: {
    label: 'Upload',
    dot: 'bg-cyan-500',
    badge: 'bg-cyan-100 text-cyan-800',
  },
  ATTACHMENT_DELETED: {
    label: 'File removed',
    dot: 'bg-red-400',
    badge: 'bg-red-100 text-red-800',
  },
  ENGAGEMENT_CHANGED: {
    label: 'Stage change',
    dot: 'bg-purple-500',
    badge: 'bg-purple-100 text-purple-800',
  },
  CLIENT_PROMOTED: {
    label: 'Promoted',
    dot: 'bg-green-600',
    badge: 'bg-green-100 text-green-800',
  },
};

const DEFAULT_CONFIG = {
  label: 'Activity',
  dot: 'bg-neutral-400',
  badge: 'bg-neutral-100 text-neutral-700',
};

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  const now = Date.now();
  const diffMs = now - date.getTime();
  const diffMins = Math.floor(diffMs / 60_000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

function groupByDate(activities: LeadActivity[]): Map<string, LeadActivity[]> {
  const groups = new Map<string, LeadActivity[]>();
  for (const a of activities) {
    const key = new Date(a.createdAt).toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
    const list = groups.get(key) ?? [];
    list.push(a);
    groups.set(key, list);
  }
  return groups;
}

type Props = {
  activities: LeadActivity[];
  compact?: boolean;
  limit?: number;
};

export function ActivityTimeline({ activities, compact = false, limit }: Props) {
  const sorted = [...activities].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const visible = limit ? sorted.slice(0, limit) : sorted;

  if (!visible.length) {
    return (
      <div className="rounded-xl border border-dashed border-mm-border bg-mm-bg px-6 py-10 text-center">
        <p className="text-sm font-medium text-mm-text">No activity yet</p>
        <p className="mt-1 text-sm text-mm-muted">
          Doc edits, AI runs, uploads, and stage changes will appear here.
        </p>
      </div>
    );
  }

  if (compact) {
    return (
      <ul className="space-y-3">
        {visible.map((a) => {
          const cfg = TYPE_CONFIG[a.type] ?? DEFAULT_CONFIG;
          return (
            <li key={a.id} className="flex items-start gap-3">
              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${cfg.dot}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-mm-text">{a.title}</p>
                <p className="text-xs text-mm-muted">
                  {formatRelativeTime(a.createdAt)} · {cfg.label}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  const groups = groupByDate(visible);

  return (
    <div className="space-y-8">
      {[...groups.entries()].map(([dateLabel, items]) => (
        <section key={dateLabel}>
          <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-mm-muted">
            {dateLabel}
          </h3>
          <ol className="relative space-y-0">
            {items.map((a, i) => {
              const cfg = TYPE_CONFIG[a.type] ?? DEFAULT_CONFIG;
              const isLast = i === items.length - 1;
              return (
                <li key={a.id} className="relative flex gap-4 pb-8 last:pb-0">
                  {!isLast && (
                    <span
                      className="absolute left-[11px] top-6 h-[calc(100%-12px)] w-px bg-mm-border"
                      aria-hidden
                    />
                  )}
                  <span
                    className={`relative z-10 mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ring-4 ring-mm-surface ${cfg.dot}`}
                  >
                    <span className="h-2 w-2 rounded-full bg-white/90" />
                  </span>
                  <div className="min-w-0 flex-1 rounded-xl border border-mm-border bg-mm-surface p-4 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${cfg.badge}`}
                        >
                          {cfg.label}
                        </span>
                        <p className="font-medium text-mm-text">{a.title}</p>
                      </div>
                      <time
                        className="shrink-0 text-xs text-mm-muted"
                        dateTime={a.createdAt}
                        title={new Date(a.createdAt).toLocaleString()}
                      >
                        {formatRelativeTime(a.createdAt)}
                      </time>
                    </div>
                    {a.description && (
                      <p className="mt-2 text-sm text-mm-muted">{a.description}</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
