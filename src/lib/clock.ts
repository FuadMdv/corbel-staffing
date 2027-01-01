import { hasRealClock, wallTime } from "@/company/clock";
import { addDays, dateOf, fromMinutes, toMinutes, type LocalTime } from "./time";

export const TIME_ZONE = "America/New_York";

/** The sample data is written around this moment: Wednesday evening, when tomorrow gets filled. */
const START: LocalTime = "2026-12-16T17:20";
export const TODAY = dateOf(START);
export const TOMORROW = addDays(TODAY, 1);

const startedAt = Date.now();
const LAST_MINUTE = toMinutes(`${TODAY}T23:00`);

/** The demo runs on from START in real time, so waiting offers do move on. It stops at 11 PM: the day never changes. */
export function now(): LocalTime {
  if (hasRealClock()) return wallTime(TIME_ZONE).slice(0, 16);
  const passed = Math.floor((Date.now() - startedAt) / 60_000);
  return fromMinutes(Math.min(toMinutes(START) + passed, LAST_MINUTE));
}
export const today = () => dateOf(now());
export const tomorrow = () => addDays(today(), 1);
