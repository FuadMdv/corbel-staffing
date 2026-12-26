import { bookingsByWorker, earlierThan, findCandidates, workedOrPlanned, type Place } from "@/lib/candidates";
import { TODAY, TOMORROW } from "@/lib/clock";
import { seatToFill } from "@/lib/coverage";
import { shortestRest } from "@/lib/hours";
import { addMargins, marginShare, seatMargin } from "@/lib/margin";
import { isWaiting, nextSendTime } from "@/lib/offers";
import { ROLES } from "@/lib/roles";
import { dateOf, weekdayOf, type LocalDate } from "@/lib/time";
import type { Offer, Shift } from "@/lib/types";
import type { Role } from "./session";
import { maps, placeOf, seatOf, workerName, type Schedule } from "./schedule";

/* What the staff screens show about the schedule. Only managers and recruiters may receive these. */

const candidatesFor = (schedule: Schedule, place: Place) =>
  findCandidates({ place, workers: schedule.workers, shifts: schedule.shifts, offers: schedule.offers, maps, today: TODAY });

/** What a recruiter has to do about one open seat, in a few words. */
export type SeatState = "open" | "asking" | "reply";
const stateOf = (offers: Offer[]): SeatState => {
  if (offers.some((o) => o.status === "sent" && o.reply)) return "reply";
  return isWaiting(offers) ? "asking" : "open";
};

/** Who is being asked about an empty seat: the person who has written back, otherwise the one asked last. */
function askedPerson(schedule: Schedule, offers: Offer[]) {
  const sent = offers.filter((o) => o.status === "sent").sort((a, b) => b.position - a.position);
  const offer = sent.find((o) => o.reply) ?? sent[0];
  return offer ? workerName(schedule, offer.workerId) : null;
}

const seatsOf = (schedule: Schedule, shift: Shift) =>
  shift.seats.map((seat) => {
    const offers = schedule.offers.filter((o) => o.seatId === seat.id);
    return { id: seat.id, worker: seat.workerId && workerName(schedule, seat.workerId), state: stateOf(offers), asked: askedPerson(schedule, offers) };
  });

/** Days on the chart: about two weeks back from the last day on the schedule. */
const DAYS_ON_CHART = 14;

/** Seats of each day. A no-show leaves the seat empty, as the client saw it. */
function seatsByDay(schedule: Schedule) {
  const byDay = new Map<LocalDate, { date: LocalDate; seats: number; filled: number }>();
  for (const { startsAt, seats } of schedule.shifts) {
    const date = dateOf(startsAt);
    const day = byDay.get(date) ?? { date, seats: 0, filled: 0 };
    day.seats += seats.length;
    day.filled += seats.filter((s) => s.workerId && s.outcome !== "no-show").length;
    byDay.set(date, day);
  }
  return [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date)).slice(-DAYS_ON_CHART);
}

/** What the agency keeps from the people booked on one day. */
function marginOfDay(schedule: Schedule, date: LocalDate) {
  const margins = [...bookingsByWorker(schedule.shifts)].flatMap(([workerId, own]) => {
    const worker = schedule.workers.find((w) => w.id === workerId)!;
    return own
      .filter((b) => dateOf(b.shift.startsAt) === date)
      .map((b) => seatMargin(b.shift, worker, placeOf(schedule, b.shift.id).client, earlierThan(b, own)));
  });
  const total = addMargins(margins);
  return { amount: total.margin, share: marginShare(total) };
}

/** One day for the staff. Only a manager gets the margin of the whole day. */
export function boardView(schedule: Schedule, date: LocalDate, role: Role) {
  const days = [...new Set(schedule.shifts.map((s) => dateOf(s.startsAt)))].filter((d) => d >= TOMORROW).sort();
  const booked = schedule.shifts.filter((s) => dateOf(s.startsAt) === date).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const shifts = booked.map((shift) => {
    const place = placeOf(schedule, shift.id);
    return {
      id: shift.id,
      site: place.site.name,
      roleId: shift.role,
      role: ROLES[shift.role].name,
      startsAt: shift.startsAt,
      endsAt: shift.endsAt,
      seats: seatsOf(schedule, shift),
    };
  });

  const seats = shifts.flatMap((shift) => shift.seats);
  const empty = seats.filter((seat) => !seat.worker);
  return {
    date,
    isTomorrow: date === TOMORROW,
    days,
    figures: { seats: seats.length, filled: seats.length - empty.length, open: empty.length, asked: empty.filter((seat) => seat.state !== "open").length },
    margin: role === "manager" ? marginOfDay(schedule, date) : null,
    history: seatsByDay(schedule),
    shifts,
    /** The screen opens with this seat. */
    firstOpenSeatId: seatToFill(shifts)?.id ?? null,
  };
}
export type BoardView = ReturnType<typeof boardView>;
export type BoardShift = BoardView["shifts"][number];

export function seatView(schedule: Schedule, seatId: string) {
  const { shift, site, client, seat } = seatOf(schedule, seatId);
  const offers = schedule.offers.filter((o) => o.seatId === seatId && o.status !== "closed").sort((a, b) => a.position - b.position);
  const worker = schedule.workers.find((w) => w.id === seat.workerId);
  const { candidates, excluded } = worker ? { candidates: [], excluded: [] } : candidatesFor(schedule, { shift, site, client });
  const booked = worker ? workedOrPlanned(bookingsByWorker(schedule.shifts).get(worker.id) ?? []).filter((s) => s.id !== shift.id) : [];

  return {
    id: seat.id,
    shiftId: shift.id,
    clientId: client.id,
    role: ROLES[shift.role].name,
    site: site.name,
    startsAt: shift.startsAt,
    endsAt: shift.endsAt,
    certificates: ROLES[shift.role].certificates,
    worker: worker && {
      name: worker.name,
      district: worker.district,
      driveMinutes: maps.driveMinutes(worker.spot, site.spot),
      margin: seatMargin(shift, worker, client, booked),
    },
    candidates: candidates.map((c) => ({
      id: c.worker.id,
      name: c.worker.name,
      score: c.score,
      margin: c.margin,
      facts: c.facts,
      restMinutes: shortestRest(shift, c.booked),
    })),
    excluded: excluded.map((e) => ({ id: e.worker.id, name: e.worker.name, rule: e.reasons[0].rule, reasons: e.reasons.map((r) => r.reason) })),
    offers: offers.map((o) => ({
      id: o.id,
      name: workerName(schedule, o.workerId),
      status: o.status,
      sentAt: o.sentAt,
      answeredAt: o.answeredAt,
      reply: o.reply,
      link: o.status === "sent" || o.status === "accepted" ? `/offer/${o.token}` : null,
    })),
    isAsking: isWaiting(offers),
    nextSendAt: offers.length ? nextSendTime(offers, schedule.at) : null,
  };
}
export type SeatView = ReturnType<typeof seatView>;
export type Candidate = SeatView["candidates"][number];

/** One seat with everybody who was considered for it, the rest of the crew, and the other shifts that need people. */
export function matchView(schedule: Schedule, askedSeatId: string | null) {
  const ahead = schedule.shifts.filter((s) => dateOf(s.startsAt) >= TOMORROW).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const openShifts = ahead.flatMap((shift) => {
    const seats = seatsOf(schedule, shift);
    const next = seatToFill([{ seats }]);
    return next ? [{ id: shift.id, seatId: next.id, site: placeOf(schedule, shift.id).site.name, role: ROLES[shift.role].name, startsAt: shift.startsAt, empty: seats.filter((s) => !s.worker).length }] : [];
  });
  const isKnown = ahead.some((s) => s.seats.some((seat) => seat.id === askedSeatId));
  const seatId = isKnown ? askedSeatId! : (seatToFill(ahead.map((shift) => ({ seats: seatsOf(schedule, shift) })))?.id ?? ahead[0]?.seats[0]?.id);
  if (!seatId) return null;
  return { seat: seatView(schedule, seatId), crew: seatsOf(schedule, seatOf(schedule, seatId).shift), openShifts };
}
export type MatchView = NonNullable<ReturnType<typeof matchView>>;

/** A day in the address bar may be anything. Unknown days fall back to tomorrow. */
export const readDay = (value: string | null | undefined): LocalDate =>
  value && /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= TOMORROW && !Number.isNaN(weekdayOf(value)) ? value : TOMORROW;
