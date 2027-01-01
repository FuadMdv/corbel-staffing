import { estimatedMaps } from "@/adapters/maps";
import { checkPerson, findCandidates, workedOrPlanned, type Booking } from "@/lib/candidates";
import { TODAY, TOMORROW } from "@/lib/clock";
import { breakFor } from "@/lib/hours";
import { advance, queueOffers } from "@/lib/offers";
import type { Order } from "@/lib/orders";
import { addDays, dateOf, endAfter, toMinutes, weekdayOf, weekStartOf, type LocalDate } from "@/lib/time";
import type { Client, Offer, RoleId, Seat, Shift, Site, Worker } from "@/lib/types";
import { CREWS, type Crew } from "./crews";
import { EMAILS } from "./emails";
import { PEOPLE, type PersonSeed } from "./people";
import { CLIENTS, DISTRICTS, SITES } from "./places";

/*
 * Two months of schedule, built with the same rules the app uses. Hours, show-up rates, fill rates
 * and margins on every screen are all counted from these shifts, so they always agree.
 */

const FIRST_DAY: LocalDate = "2026-10-19";
const LAST_DAY: LocalDate = "2026-12-18";
const THANKSGIVING: LocalDate = "2026-11-26";
const EVENING: string = `${TODAY}T17:20`;

/** Bookings for people without a crew, so that the first screen shows real rest gaps and a full week. */
const FIXED_BOOKINGS: { name: string; crewId: string; date: LocalDate }[] = [
  { name: "Ray Kowalski", crewId: "ostrander-pick", date: "2026-12-14" },
  { name: "Ray Kowalski", crewId: "ostrander-pick", date: "2026-12-15" },
  { name: "Ray Kowalski", crewId: "ostrander-pick", date: "2026-12-16" },
  { name: "Ray Kowalski", crewId: "larkmoor-lift", date: "2026-12-18" },
  { name: "Marisol Acosta", crewId: "redfern-early", date: "2026-12-16" },
  { name: "Simone Archer", crewId: "redfern-early", date: "2026-12-18" },
];

export type Data = { workers: Worker[]; clients: Client[]; sites: Site[]; shifts: Shift[]; offers: Offer[]; orders: Order[] };

/** A small random generator with a fixed start, so the sample data is the same every time. */
function seededRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const idOf = (name: string) => name.toLowerCase().replace(/[^a-z]+/g, "-");
const runsOn = (crew: Crew, date: LocalDate) =>
  date !== THANKSGIVING && date >= (crew.since ?? FIRST_DAY) && (crew.weekdays.includes(weekdayOf(date)) || !!crew.extraDays?.includes(date));

/** A higher rate is agreed for the work a person's best card is for. The same person picks boxes at the normal rate. */
function payFloorsOf({ cards, payFloor }: PersonSeed): Worker["payFloors"] {
  const has = (id: string) => cards.some((card) => card.id === id);
  const roles: RoleId[] = has("forklift") ? ["forklift"] : has("chemical") ? ["sanitation"] : ["picker", "packer", "loader"];
  return Object.fromEntries(roles.map((role) => [role, payFloor]));
}

function buildShift(crew: Crew, date: LocalDate): Shift {
  const startsAt = `${date}T${crew.starts}`;
  const endsAt = endAfter(startsAt, crew.ends);
  const id = `${date}-${crew.id}`;
  const seats = Array.from({ length: crew.seats }, (_, i): Seat => ({ id: `${id}-${i + 1}`, workerId: null, outcome: "planned", hoursApproved: false }));
  return { id, siteId: crew.siteId, role: crew.role, startsAt, endsAt, breakMinutes: breakFor(toMinutes(endsAt) - toMinutes(startsAt)), seats };
}

export function buildSeed(newId: () => string): Data {
  const random = seededRandom(20261216);
  const clients = structuredClone(CLIENTS);
  const workers: Worker[] = PEOPLE.map((p) => ({
    id: idOf(p.name),
    name: p.name,
    district: p.district,
    spot: DISTRICTS[p.district],
    maxDriveMinutes: p.maxDrive,
    certificates: p.cards,
    payFloors: payFloorsOf(p),
    ratings: {},
  }));
  const people = PEOPLE.map((seed, i) => ({ seed, worker: workers[i], bookings: [] as Booking[] }));
  const placeOf = (shift: Shift) => {
    const site = SITES.find((s) => s.id === shift.siteId)!;
    return { shift, site, client: clients.find((c) => c.id === site.clientId)! };
  };
  const canTake = (shift: Shift, person: (typeof people)[number]) => checkPerson(placeOf(shift), person, estimatedMaps).blocks.length === 0;

  const thisWeek = weekStartOf(TODAY);
  const shifts: Shift[] = [];
  for (let date = FIRST_DAY; date <= LAST_DAY; date = addDays(date, 1)) {
    for (const crew of CREWS.filter((c) => runsOn(c, date))) {
      const shift = buildShift(crew, date);
      shifts.push(shift);
      const isAhead = date >= TOMORROW;
      const regulars = people.filter((p) => p.seed.crew === crew.id);

      shift.seats.forEach((seat, i) => {
        const regular = regulars[i];
        const fixed = FIXED_BOOKINGS.filter((b) => b.date === date && b.crewId === crew.id).map((b) => people.find((p) => p.seed.name === b.name)!)[shift.seats.length - 1 - i];
        const takesDayOff = !isAhead && random() < 0.05;
        let person = fixed ?? (regular && !takesDayOff && canTake(shift, regular) ? regular : undefined);
        // Before today's shifts somebody already filled most gaps. Tomorrow's gaps are still open.
        if (!person && !isAhead && random() < 0.88) {
          const free = people.filter((p) => !p.seed.crew && canTake(shift, p));
          person = free[Math.floor(random() * free.length)];
        }
        if (person) {
          seat.workerId = person.worker.id;
          person.bookings.push({ shift, seat });
        }
      });
    }
  }

  // What happened in each past seat is decided last: during planning nobody knows about a no-show yet.
  for (const shift of shifts.filter((s) => s.endsAt <= EVENING)) {
    for (const seat of shift.seats) {
      const person = people.find((p) => p.worker.id === seat.workerId);
      seat.outcome = !person ? "unfilled" : random() < person.seed.misses ? "no-show" : "worked";
      seat.hoursApproved = seat.outcome === "worked" && dateOf(shift.startsAt) < thisWeek;
    }
  }

  for (const { seed, worker, bookings } of people) {
    for (const shift of workedOrPlanned(bookings)) {
      // Unreliable people are rated a little lower.
      worker.ratings[placeOf(shift).client.id] ??= Math.round((4.9 - seed.misses * 6 - random() * 0.7) * 10) / 10;
    }
  }

  const orders: Order[] = EMAILS.map(({ id, clientId, from, subject, text, receivedAt, reading }) => ({
    id,
    clientId,
    from,
    subject,
    text,
    receivedAt,
    status: "waiting",
    totalPeople: reading.totalPeople,
    notes: reading.notes,
    lines: reading.lines.map((line, i) => ({ ...line, id: `${id}-${i + 1}` })),
  }));

  // One queue is already running: the night cleaning shift at the bakery.
  const cleaning = shifts.find((s) => s.id === `${dateOf(TOMORROW)}-bakery-clean`)!;
  const openSeat = cleaning.seats.find((s) => !s.workerId)!;
  const { candidates } = findCandidates({ place: placeOf(cleaning), workers, shifts, offers: [], maps: estimatedMaps, today: TODAY });
  const queued = queueOffers({ seatId: openSeat.id, shiftId: cleaning.id, workerIds: candidates.map((c) => c.worker.id), newId });
  const started = advance(queued.map((o) => (o.position === 1 ? { ...o, status: "sent" as const, sentAt: `${TODAY}T17:04` } : o)), `${TODAY}T17:14`);
  const offers = started.map((offer): Offer =>
    offer.position === 1
      ? {
          ...offer,
          reply: {
            text: "ya i can do thurs but need ride",
            receivedAt: `${TODAY}T17:11`,
            reading: { meaning: "question", summary: "Can work Thursday, but needs a ride." },
          },
        }
      : offer,
  );

  return { workers, clients, sites: SITES, shifts, offers, orders };
}
