import type { LocalTime } from "./time";

type SeatOnShift = { worker: string | null; state: string };

export const emptySeats = <S extends SeatOnShift>(shift: { seats: S[] }) => shift.seats.filter((seat) => !seat.worker);

/** The seat to work on first: one nobody has been asked about, otherwise any empty one. */
export function seatToFill<S extends SeatOnShift>(shifts: { seats: S[] }[]): S | null {
  const empty = shifts.flatMap(emptySeats);
  return empty.find((seat) => seat.state === "open") ?? empty[0] ?? null;
}

/** The row of each shift in the plan of the day: the first one that is free by then, so that no two bars overlap. */
export function lanesOf(shifts: { startsAt: LocalTime; endsAt: LocalTime }[]) {
  const freeFrom: LocalTime[] = [];
  return shifts.map(({ startsAt, endsAt }) => {
    const free = freeFrom.findIndex((time) => time <= startsAt);
    const lane = free === -1 ? freeFrom.length : free;
    freeFrom[lane] = endsAt;
    return lane;
  });
}
