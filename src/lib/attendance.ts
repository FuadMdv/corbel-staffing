import type { LocalTime } from "./time";
import type { Shift } from "./types";

/** When a shift is over, everybody who was booked counts as worked until the supervisor says that somebody did not come. */
export function settle(shifts: Shift[], at: LocalTime) {
  for (const shift of shifts.filter(({ endsAt }) => endsAt <= at)) {
    for (const seat of shift.seats) if (seat.outcome === "planned") seat.outcome = seat.workerId ? "worked" : "unfilled";
  }
}
