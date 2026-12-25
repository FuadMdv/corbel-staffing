type SeatOnShift = { worker: string | null; state: string };

export const emptySeats = <S extends SeatOnShift>(shift: { seats: S[] }) => shift.seats.filter((seat) => !seat.worker);

/** The seat to work on first: one nobody has been asked about, otherwise any empty one. */
export function seatToFill<S extends SeatOnShift>(shifts: { seats: S[] }[]): S | null {
  const empty = shifts.flatMap(emptySeats);
  return empty.find((seat) => seat.state === "open") ?? empty[0] ?? null;
}

/** Shifts that still need people, in the order of the day. Full ones are kept apart, except the one somebody has open. */
export function splitShifts<T extends { id: string; seats: SeatOnShift[] }>(shifts: T[], openShiftId: string | null) {
  const needsWork = (shift: T) => emptySeats(shift).length > 0 || shift.id === openShiftId;
  return { short: shifts.filter(needsWork), full: shifts.filter((shift) => !needsWork(shift)) };
}
