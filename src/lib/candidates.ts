import type { Maps } from "@/adapters/maps";
import { findBlocks, type Block } from "./eligibility";
import { seatMargin, type Margin } from "./margin";
import { byRank, scoreWorker, type Facts, type Score } from "./rank";
import { addDays, dateOf, weekStartOf, type LocalDate } from "./time";
import type { Client, Offer, Seat, Shift, ShiftTime, Site, Worker } from "./types";

export type Booking = { shift: Shift; seat: Seat };

/** Every seat a person was booked for, oldest first. */
export function bookingsByWorker(shifts: Shift[]): Map<string, Booking[]> {
  const byWorker = new Map<string, Booking[]>();
  for (const shift of [...shifts].sort((a, b) => a.startsAt.localeCompare(b.startsAt))) {
    for (const seat of shift.seats) {
      if (!seat.workerId) continue;
      const list = byWorker.get(seat.workerId);
      if (list) list.push({ shift, seat });
      else byWorker.set(seat.workerId, [{ shift, seat }]);
    }
  }
  return byWorker;
}

/** A no-show took no hours and needs no rest, so it does not count as work. */
export const workedOrPlanned = (bookings: Booking[]): Shift[] => bookings.filter((b) => b.seat.outcome !== "no-show").map((b) => b.shift);

/** Hours before this shift in the same week decide whether it was overtime. */
export const earlierThan = (booking: Booking, own: Booking[]) => workedOrPlanned(own).filter((s) => s.startsAt < booking.shift.startsAt);

/** The shifts close enough to matter for rest and weekly hours. */
function around(shift: Shift, bookings: Booking[]): Shift[] {
  const from = addDays(dateOf(shift.startsAt), -8);
  const to = addDays(dateOf(shift.startsAt), 9);
  return workedOrPlanned(bookings).filter((other) => other.startsAt >= from && other.startsAt < to);
}

export function showRecord(bookings: Booking[], today: LocalDate) {
  const past = bookings.filter((b) => b.shift.startsAt >= addDays(today, -60) && (b.seat.outcome === "worked" || b.seat.outcome === "no-show"));
  return { booked60: past.length, shown60: past.filter((b) => b.seat.outcome === "worked").length };
}

export type Place = { shift: Shift; site: Site; client: Client };
type Person = { worker: Worker; bookings: Booking[] };

export function checkPerson({ shift, site, client }: Place, { worker, bookings }: Person, maps: Maps) {
  const booked = around(shift, bookings);
  const driveMinutes = maps.driveMinutes(worker.spot, site.spot);
  return { booked, driveMinutes, blocks: findBlocks({ worker, shift, client, booked, driveMinutes }) };
}

export type Candidate = { worker: Worker; facts: Facts; score: Score; margin: Margin; booked: Shift[] };
export type Rule = Block["rule"] | "asked";
export type Excluded = { worker: Worker; reasons: { rule: Rule; reason: string }[] };

const overlaps = (a: ShiftTime, b: ShiftTime) => a.startsAt < b.endsAt && b.startsAt < a.endsAt;

type Search = { place: Place; workers: Worker[]; shifts: Shift[]; offers: Offer[]; maps: Maps; today: LocalDate };

/** Splits everybody into people who can take the shift, best first, and people who cannot, with the reasons. */
export function findCandidates({ place, workers, shifts, offers, maps, today }: Search) {
  const bookings = bookingsByWorker(shifts);
  const shiftById = new Map(shifts.map((shift) => [shift.id, shift]));
  const weekStart = weekStartOf(dateOf(place.shift.startsAt));
  const candidates: Candidate[] = [];
  const excluded: Excluded[] = [];

  for (const worker of workers) {
    const own = bookings.get(worker.id) ?? [];
    const { booked, driveMinutes, blocks } = checkPerson(place, { worker, bookings: own }, maps);
    const reasons: Excluded["reasons"] = [...blocks];

    // One person must not hold two open offers for the same hours, or two seats would count on them.
    for (const offer of offers.filter((o) => o.workerId === worker.id)) {
      const offered = shiftById.get(offer.shiftId);
      if (!offered) continue;
      if (offer.status === "declined" && offer.shiftId === place.shift.id) reasons.push({ rule: "asked", reason: "Said no to this shift" });
      if ((offer.status === "sent" || offer.status === "queued") && overlaps(offered, place.shift)) reasons.push({ rule: "asked", reason: "Is being asked about a shift at this time" });
    }

    if (reasons.length) {
      excluded.push({ worker, reasons });
      continue;
    }
    const facts: Facts = {
      ...showRecord(own, today),
      driveMinutes,
      shiftsThisWeek: booked.filter((s) => weekStartOf(dateOf(s.startsAt)) === weekStart).length,
      clientRating: worker.ratings[place.client.id] ?? null,
    };
    candidates.push({ worker, facts, score: scoreWorker(facts), margin: seatMargin(place.shift, worker, place.client, booked), booked });
  }

  candidates.sort((a, b) => byRank({ ...a, name: a.worker.name }, { ...b, name: b.worker.name }));
  return { candidates, excluded };
}
