import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import {
  updateWatchSchedule,
  type WatchScheduleInput,
  type WatchStatus,
} from '../../api/intelligence';

const WEEKDAYS = [
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
  { value: 7, label: 'Sunday' },
];

const TIMEZONES = [
  'Asia/Tokyo',
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Asia/Singapore',
];

type Props = {
  watch: WatchStatus;
  onSaved?: () => void;
  compact?: boolean;
};

function toTimeValue(hour: number, minute: number) {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function fromTimeValue(value: string) {
  const [h, m] = value.split(':').map(Number);
  return { hour: h ?? 8, minute: m ?? 0 };
}

export function WatchScheduleEditor({ watch, onSaved, compact }: Props) {
  const queryClient = useQueryClient();
  const [cadence, setCadence] = useState<'DAILY' | 'WEEKLY'>(
    watch.cadence === 'WEEKLY' ? 'WEEKLY' : 'DAILY',
  );
  const [time, setTime] = useState(
    toTimeValue(watch.scheduleHour, watch.scheduleMinute),
  );
  const [weekday, setWeekday] = useState(watch.scheduleWeekday ?? 1);
  const [timezone, setTimezone] = useState(watch.timezone);

  useEffect(() => {
    setCadence(watch.cadence === 'WEEKLY' ? 'WEEKLY' : 'DAILY');
    setTime(toTimeValue(watch.scheduleHour, watch.scheduleMinute));
    setWeekday(watch.scheduleWeekday ?? 1);
    setTimezone(watch.timezone);
  }, [watch]);

  const saveMut = useMutation({
    mutationFn: (body: WatchScheduleInput) =>
      updateWatchSchedule(watch.id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['morning-brief'] });
      queryClient.invalidateQueries({ queryKey: ['intelligence-clients'] });
      onSaved?.();
    },
  });

  function save() {
    const { hour, minute } = fromTimeValue(time);
    const body: WatchScheduleInput = {
      cadence,
      scheduleHour: hour,
      scheduleMinute: minute,
      scheduleWeekday: cadence === 'WEEKLY' ? weekday : undefined,
      timezone,
    };
    saveMut.mutate(body);
  }

  const gridClass = compact
    ? 'mt-3 grid gap-3 sm:grid-cols-2'
    : 'mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4';

  return (
    <div className={compact ? '' : 'rounded-xl border border-mm-border bg-mm-bg p-4'}>
      {!compact && (
        <p className="text-sm font-medium text-mm-text">Scan schedule</p>
      )}
      <div className={gridClass}>
        <label className="block text-sm">
          <span className="text-xs text-mm-muted">Frequency</span>
          <select
            value={cadence}
            onChange={(e) => setCadence(e.target.value as 'DAILY' | 'WEEKLY')}
            className="mt-1 w-full rounded-lg border border-mm-border bg-white px-3 py-2 text-sm"
          >
            <option value="DAILY">Daily</option>
            <option value="WEEKLY">Weekly</option>
          </select>
        </label>

        {cadence === 'WEEKLY' && (
          <label className="block text-sm">
            <span className="text-xs text-mm-muted">Day</span>
            <select
              value={weekday}
              onChange={(e) => setWeekday(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-mm-border bg-white px-3 py-2 text-sm"
            >
              {WEEKDAYS.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="block text-sm">
          <span className="text-xs text-mm-muted">Time</span>
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="mt-1 w-full rounded-lg border border-mm-border bg-white px-3 py-2 text-sm"
          />
        </label>

        <label className="block text-sm">
          <span className="text-xs text-mm-muted">Timezone</span>
          <select
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className="mt-1 w-full rounded-lg border border-mm-border bg-white px-3 py-2 text-sm"
          >
            {TIMEZONES.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={save}
          disabled={saveMut.isPending}
          className="rounded-lg bg-mm-text px-3 py-1.5 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
        >
          {saveMut.isPending ? 'Saving…' : 'Save schedule'}
        </button>
        {watch.nextRunAt && (
          <p className="text-xs text-mm-muted">
            Next scan {new Date(watch.nextRunAt).toLocaleString()}
          </p>
        )}
        {saveMut.isError && (
          <p className="text-xs text-red-600">Could not save schedule.</p>
        )}
      </div>
    </div>
  );
}
