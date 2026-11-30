import { formatRelativeTime, isStale } from '../../utils/format-relative-time';

type Props = {
  date: string | Date | null | undefined;
  staleDays?: number;
  className?: string;
};

export function RelativeTime({ date, staleDays = 7, className = '' }: Props) {
  if (!date) {
    return <span className={`text-mm-muted ${className}`}>—</span>;
  }

  const full = new Date(date).toLocaleString();
  const relative = formatRelativeTime(date);
  const stale = staleDays > 0 && isStale(date, staleDays);

  return (
    <time
      dateTime={typeof date === 'string' ? date : date.toISOString()}
      title={full}
      className={`${stale ? 'font-medium text-amber-700' : 'text-mm-muted'} ${className}`}
    >
      {relative}
    </time>
  );
}
