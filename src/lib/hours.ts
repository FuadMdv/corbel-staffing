import { addDays, DAY, dateOf, HOUR, toMinutes, weekStartOf, type LocalDate } from "./time";
import type { ShiftTime } from "./types";

export const WEEK_LIMIT = 40 * HOUR;

/** Shifts longer than six hours carry one unpaid half-hour break. */
export const breakFor = (lengthMinutes: number) => (lengthMinutes > 6 * HOUR ? 30 : 0);

export const paidMinutes = (shift: ShiftTime) => toMinutes(shift.endsAt) - toMinutes(shift.startsAt) - shift.breakMinutes;

/** A Sunday night shift belongs to two work weeks, so its hours are split at midnight. */
export function paidMinutesInWeek(shift: ShiftTime, weekStart: LocalDate) {
  const from = toMinutes(weekStart);
  const to = from + 7 * DAY;
  const start = toMinutes(shift.startsAt);
  const end = toMinutes(shift.endsAt);
  const inside = Math.max(0, Math.min(end, to) - Math.max(start, from));
  const middle = (start + end) / 2;
  const breakIsInside = middle >= from && middle < to;
  return inside - (breakIsInside ? shift.breakMinutes : 0);
}

export const weekMinutes = (shifts: ShiftTime[], weekStart: LocalDate) =>
  shifts.reduce((sum, shift) => sum + paidMinutesInWeek(shift, weekStart), 0);

/** The work weeks a shift touches: one, or two when it crosses Sunday midnight. */
export function weeksOf(shift: ShiftTime): LocalDate[] {
  const first = weekStartOf(dateOf(shift.startsAt));
  return toMinutes(shift.endsAt) > toMinutes(first) + 7 * DAY ? [first, addDays(first, 7)] : [first];
}

/** Minutes of this shift that go over 40 hours, given everything else the person is booked for. */
export function overtimeMinutes(shift: ShiftTime, booked: ShiftTime[]) {
  return weeksOf(shift).reduce((sum, week) => {
    const before = weekMinutes(booked, week);
    const after = before + paidMinutesInWeek(shift, week);
    return sum + Math.max(0, after - WEEK_LIMIT) - Math.max(0, before - WEEK_LIMIT);
  }, 0);
}

/** The shorter of the two breaks around a shift: after the person's shift before it, or before the one after it. Null when there are no others. */
export function shortestRest(shift: ShiftTime, booked: ShiftTime[]): number | null {
  const start = toMinutes(shift.startsAt);
  const end = toMinutes(shift.endsAt);
  const breaks = booked.map((other) => (other.endsAt <= shift.startsAt ? start - toMinutes(other.endsAt) : toMinutes(other.startsAt) - end));
  return breaks.length ? Math.min(...breaks) : null;
}
