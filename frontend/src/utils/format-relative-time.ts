const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

export function formatRelativeTime(
  date: string | Date,
  now = Date.now(),
): string {
  const then = typeof date === 'string' ? new Date(date).getTime() : date.getTime();
  if (Number.isNaN(then)) return '—';

  const diff = now - then;
  if (diff < MINUTE) return 'Just now';
  if (diff < HOUR) {
    const m = Math.floor(diff / MINUTE);
    return `${m}m ago`;
  }
  if (diff < DAY) {
    const h = Math.floor(diff / HOUR);
    return `${h}h ago`;
  }
  if (diff < WEEK) {
    const d = Math.floor(diff / DAY);
    return `${d}d ago`;
  }
  if (diff < 4 * WEEK) {
    const w = Math.floor(diff / WEEK);
    return `${w}w ago`;
  }

  return new Date(then).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function isStale(date: string | Date | null | undefined, days = 7): boolean {
  if (!date) return false;
  const then = typeof date === 'string' ? new Date(date).getTime() : date.getTime();
  if (Number.isNaN(then)) return false;
  return Date.now() - then > days * DAY;
}
