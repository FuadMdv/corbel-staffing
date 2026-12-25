/**
 * Shift times are wall-clock times in Atlanta, written "2026-12-17T06:00".
 * Date.UTC is used only as a calculator, so the server's own time zone never matters.
 */
export type LocalTime = string;
export type LocalDate = string;

export const HOUR = 60;
export const DAY = 24 * HOUR;

export const toMinutes = (time: LocalTime) => Date.parse(`${time.length === 10 ? `${time}T00:00` : time}:00Z`) / 60_000;
export const fromMinutes = (minutes: number): LocalTime => new Date(minutes * 60_000).toISOString().slice(0, 16);

export const dateOf = (time: LocalTime): LocalDate => time.slice(0, 10);
export const addDays = (date: LocalDate, days: number): LocalDate => dateOf(fromMinutes(toMinutes(date) + days * DAY));

/** 0 is Monday, because the work week runs Monday to Sunday. */
export const weekdayOf = (date: LocalDate) => (new Date(toMinutes(date) * 60_000).getUTCDay() + 6) % 7;
export const weekStartOf = (date: LocalDate) => addDays(date, -weekdayOf(date));

/** An end time at or before the start time belongs to the next day. */
export function endAfter(startsAt: LocalTime, endClock: string): LocalTime {
  const sameDay = `${dateOf(startsAt)}T${endClock}`;
  return sameDay > startsAt ? sameDay : `${addDays(dateOf(startsAt), 1)}T${endClock}`;
}

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" });
  return (time: string) => formatter.format(toMinutes(time) * 60_000);
};

/** "6:00 AM" */
export const clockText = format({ hour: "numeric", minute: "2-digit" });
/** "Thursday, December 17" */
export const longDate = format({ weekday: "long", month: "long", day: "numeric" });
/** "Thu, Dec 17" */
export const shortDate = format({ weekday: "short", month: "short", day: "numeric" });
/** "Dec 17" */
export const monthDay = format({ month: "short", day: "numeric" });
/** "Jan 3, 2027", for expiry dates that may fall in another year. */
export const fullDate = format({ month: "short", day: "numeric", year: "numeric" });

export const timeRange = (from: LocalTime, to: LocalTime) => `${clockText(from)} – ${clockText(to)}`;

/** "8 h" or "9 h 59 min" */
export function durationText(minutes: number) {
  const hours = Math.floor(minutes / HOUR);
  const rest = Math.round(minutes % HOUR);
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}
