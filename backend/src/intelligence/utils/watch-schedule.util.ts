import { BadRequestException } from '@nestjs/common';
import { WatchCadence } from '@prisma/client';

export type WatchScheduleInput = {
  cadence: WatchCadence;
  scheduleHour: number;
  scheduleMinute: number;
  scheduleWeekday: number | null;
  timezone: string;
};

const WEEKDAY_LABELS: Record<number, string> = {
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
  7: 'Sunday',
};

const SHORT_WEEKDAY: Record<string, number> = {
  Sun: 7,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function defaultWatchSchedule(): WatchScheduleInput {
  return {
    cadence: WatchCadence.DAILY,
    scheduleHour: 8,
    scheduleMinute: 0,
    scheduleWeekday: null,
    timezone: 'Asia/Tokyo',
  };
}

export function validateWatchSchedule(input: WatchScheduleInput) {
  if (input.scheduleHour < 0 || input.scheduleHour > 23) {
    throw new BadRequestException('scheduleHour must be 0–23');
  }
  if (input.scheduleMinute < 0 || input.scheduleMinute > 59) {
    throw new BadRequestException('scheduleMinute must be 0–59');
  }
  if (!input.timezone?.trim()) {
    throw new BadRequestException('timezone is required');
  }
  try {
    Intl.DateTimeFormat(undefined, { timeZone: input.timezone });
  } catch {
    throw new BadRequestException(`Invalid timezone: ${input.timezone}`);
  }
  if (input.cadence === WatchCadence.WEEKLY) {
    if (
      input.scheduleWeekday == null ||
      input.scheduleWeekday < 1 ||
      input.scheduleWeekday > 7
    ) {
      throw new BadRequestException(
        'scheduleWeekday (1=Mon … 7=Sun) is required for weekly scans',
      );
    }
  }
}

function zonedComponents(date: Date, timeZone: string) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    weekday: 'short',
  });
  const parts = Object.fromEntries(
    formatter
      .formatToParts(date)
      .filter((p) => p.type !== 'literal')
      .map((p) => [p.type, p.value]),
  );
  const hour = Number(parts.hour);
  return {
    hour: hour === 24 ? 0 : hour,
    minute: Number(parts.minute),
    isoWeekday: SHORT_WEEKDAY[parts.weekday] ?? 1,
  };
}

/** Next scheduled run strictly after `after` (UTC instant). */
export function computeNextRunAt(
  schedule: WatchScheduleInput,
  after: Date = new Date(),
): Date {
  validateWatchSchedule(schedule);
  const startMs = after.getTime() + 60_000;
  const maxMs = after.getTime() + 8 * 24 * 60 * 60 * 1000;

  for (let t = startMs; t <= maxMs; t += 60_000) {
    const d = new Date(t);
    const z = zonedComponents(d, schedule.timezone);
    if (
      z.hour !== schedule.scheduleHour ||
      z.minute !== schedule.scheduleMinute
    ) {
      continue;
    }
    if (schedule.cadence === WatchCadence.WEEKLY) {
      if (schedule.scheduleWeekday !== z.isoWeekday) continue;
    }
    return d;
  }

  return new Date(after.getTime() + 24 * 60 * 60 * 1000);
}

export function formatScheduleLabel(schedule: WatchScheduleInput): string {
  const hh = String(schedule.scheduleHour).padStart(2, '0');
  const mm = String(schedule.scheduleMinute).padStart(2, '0');
  const time = `${hh}:${mm}`;
  if (schedule.cadence === WatchCadence.WEEKLY && schedule.scheduleWeekday) {
    const day = WEEKDAY_LABELS[schedule.scheduleWeekday] ?? 'Monday';
    return `Every ${day} at ${time} (${schedule.timezone})`;
  }
  return `Daily at ${time} (${schedule.timezone})`;
}

export function scheduleFromWatch(watch: {
  cadence: WatchCadence;
  scheduleHour: number;
  scheduleMinute: number;
  scheduleWeekday: number | null;
  timezone: string;
}): WatchScheduleInput {
  return {
    cadence: watch.cadence,
    scheduleHour: watch.scheduleHour,
    scheduleMinute: watch.scheduleMinute,
    scheduleWeekday: watch.scheduleWeekday,
    timezone: watch.timezone,
  };
}
