/**
 * Implements: TC-21, LON-F34, BRL-72, ASM-046
 * Working-time arithmetic (pure). Timestamps are UTC; working days / hours are evaluated in a fixed
 * UTC offset (TZ_OFFSET_HOURS). A "local" Date here is a Date whose UTC fields hold the local clock time.
 */
import type { WorkTime } from '../parameters/parameters.service';

const DAY_CODES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;
const MIN = 60_000;
const DAY_MIN = 24 * 60;

const toLocal = (utc: Date, tz: number): Date => new Date(utc.getTime() + tz * 3_600_000);
const toUtc = (local: Date, tz: number): Date => new Date(local.getTime() - tz * 3_600_000);
const minutesOfDay = (d: Date): number => d.getUTCHours() * 60 + d.getUTCMinutes();
const dayCode = (d: Date): string => DAY_CODES[d.getUTCDay()];
const startOfLocalDay = (d: Date): Date => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));

/** Moves a local time forward to the next moment that is inside working hours. */
function nextWorkingMoment(local: Date, wt: WorkTime): Date {
  let cursor = local;
  for (let guard = 0; guard < 14; guard += 1) {
    const mod = minutesOfDay(cursor);
    if (wt.workDays.includes(dayCode(cursor))) {
      if (mod < wt.startMinutes) return new Date(startOfLocalDay(cursor).getTime() + wt.startMinutes * MIN);
      if (mod < wt.endMinutes) return cursor;
    }
    cursor = new Date(startOfLocalDay(cursor).getTime() + DAY_MIN * MIN);
  }
  return cursor; // no working day configured: treat as continuous time
}

/** Due time = start + target working hours, counting only hours inside WORK_HOURS on WORK_DAYS. */
export function dueAt(start: Date, hours: number, wt: WorkTime, tzOffsetHours: number): Date {
  let remaining = Math.round(hours * 60);
  let cursor = nextWorkingMoment(toLocal(start, tzOffsetHours), wt);
  while (remaining > 0) {
    const available = wt.endMinutes - minutesOfDay(cursor);
    if (remaining <= available) {
      cursor = new Date(cursor.getTime() + remaining * MIN);
      remaining = 0;
    } else {
      remaining -= available;
      cursor = nextWorkingMoment(new Date(startOfLocalDay(cursor).getTime() + DAY_MIN * MIN), wt);
    }
  }
  return toUtc(cursor, tzOffsetHours);
}

/** Working hours between two UTC moments (used by report RPT-02). */
export function workingHoursBetween(from: Date, to: Date, wt: WorkTime, tzOffsetHours: number): number {
  if (to <= from) return 0;
  let cursor = nextWorkingMoment(toLocal(from, tzOffsetHours), wt);
  const end = toLocal(to, tzOffsetHours);
  let minutes = 0;
  while (cursor < end) {
    const dayEnd = new Date(startOfLocalDay(cursor).getTime() + wt.endMinutes * MIN);
    const stop = end < dayEnd ? end : dayEnd;
    minutes += Math.max(0, (stop.getTime() - cursor.getTime()) / MIN);
    cursor = nextWorkingMoment(new Date(startOfLocalDay(cursor).getTime() + DAY_MIN * MIN), wt);
  }
  return Math.round((minutes / 60) * 10) / 10;
}
