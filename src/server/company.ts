import { bookingsByWorker, earlierThan, showRecord, workedOrPlanned } from "@/lib/candidates";
import { TODAY } from "@/lib/clock";
import { paidMinutes, paidMinutesInWeek, WEEK_LIMIT, weekMinutes } from "@/lib/hours";
import { addMargins, MARGIN_TARGET, marginShare, seatMargin, type Margin } from "@/lib/margin";
import { CERTIFICATES, ROLES } from "@/lib/roles";
import { addDays, dateOf, weekdayOf, weekStartOf, type LocalDate } from "@/lib/time";
import type { PayrollRow } from "@/adapters/payroll";
import { placeOf, workerName, type Schedule } from "./schedule";
import { AppError } from "./errors";

/* Workers, clients and money. Everything is counted from the same shifts the schedule shows. */

const CARD_WARNING_DAYS = 30;
const THIS_WEEK = weekStartOf(TODAY);
const LAST_CLOSED_WEEK = addDays(THIS_WEEK, -7);

export function workersView(schedule: Schedule) {
  const bookings = bookingsByWorker(schedule.shifts);
  const siteName = (id: string) => schedule.sites.find((s) => s.id === id)?.name ?? "";
  const people = schedule.workers.map((worker) => {
    const own = bookings.get(worker.id) ?? [];
    const week = own.filter((b) => b.seat.outcome !== "no-show" && paidMinutesInWeek(b.shift, THIS_WEEK) > 0);
    return {
      id: worker.id,
      name: worker.name,
      district: worker.district,
      maxDriveMinutes: worker.maxDriveMinutes,
      cards: worker.certificates.map((card) => ({
        id: card.id,
        name: CERTIFICATES[card.id],
        expires: card.expires,
        state: card.expires <= TODAY ? ("expired" as const) : card.expires <= addDays(TODAY, CARD_WARNING_DAYS) ? ("soon" as const) : ("valid" as const),
      })),
      week: week.map(({ shift, seat }) => ({ id: seat.id, startsAt: shift.startsAt, endsAt: shift.endsAt, site: siteName(shift.siteId), role: ROLES[shift.role].name, isDone: seat.outcome === "worked" })),
      weekMinutes: weekMinutes(workedOrPlanned(own), THIS_WEEK),
      ...showRecord(own, TODAY),
      lastShifts: own
        .filter((b) => b.seat.outcome === "worked" || b.seat.outcome === "no-show")
        .slice(-5)
        .reverse()
        .map(({ shift, seat }) => ({ id: seat.id, startsAt: shift.startsAt, site: siteName(shift.siteId), role: ROLES[shift.role].name, came: seat.outcome === "worked" })),
    };
  });
  people.sort((a, b) => a.name.localeCompare(b.name));
  return { weekStart: THIS_WEEK, people };
}
export type WorkersView = ReturnType<typeof workersView>;
export type WorkerRow = WorkersView["people"][number];

const DAYS_IN_WEEK = 7;

/**
 * The last four closed weeks at one client: how many people were ordered and how many worked, by day.
 * A no-show counts as missing, because the client did not get the person.
 */
function fillHistory(schedule: Schedule, siteIds: string[]) {
  return [28, 21, 14, 7].map((daysBack) => {
    const weekStart = addDays(THIS_WEEK, -daysBack);
    const shifts = schedule.shifts.filter((s) => siteIds.includes(s.siteId) && weekStartOf(dateOf(s.startsAt)) === weekStart);
    const days = Array.from({ length: DAYS_IN_WEEK }, (_, day) => ({ date: addDays(weekStart, day), seats: 0, filled: 0 }));
    for (const shift of shifts) {
      const day = days[weekdayOf(dateOf(shift.startsAt))];
      day.seats += shift.seats.length;
      day.filled += shift.seats.filter((s) => s.outcome === "worked").length;
    }
    const total = (key: "seats" | "filled") => days.reduce((sum, day) => sum + day[key], 0);
    return { weekStart, ordered: total("seats"), filled: total("filled"), days };
  });
}

export function clientsView(schedule: Schedule) {
  return schedule.clients.map((client) => {
    const sites = schedule.sites.filter((s) => s.clientId === client.id);
    const history = fillHistory(schedule, sites.map((s) => s.id));
    return {
      id: client.id,
      name: client.name,
      contact: client.contact,
      paysOvertime: client.paysOvertime,
      sites: sites.map((s) => s.district),
      history,
      ordered: history.reduce((sum, d) => sum + d.ordered, 0),
      filled: history.reduce((sum, d) => sum + d.filled, 0),
      rates: client.rates.map((rate) => {
        const burden = Math.round((rate.pay * ROLES[rate.role].burden) / 10_000);
        return { roleId: rate.role, role: ROLES[rate.role].name, bill: rate.bill, pay: rate.pay, burden, margin: rate.bill - rate.pay - burden };
      }),
      doNotReturn: client.doNotReturn.map((entry) => ({ ...entry, name: workerName(schedule, entry.workerId) })),
    };
  });
}
export type ClientView = ReturnType<typeof clientsView>[number];

export function marginView(schedule: Schedule, askedWeek: string | null) {
  const perWeek = new Map<LocalDate, Map<string, Margin[]>>();
  for (const [workerId, own] of bookingsByWorker(schedule.shifts)) {
    const worker = schedule.workers.find((w) => w.id === workerId);
    for (const booking of own) {
      const week = weekStartOf(dateOf(booking.shift.startsAt));
      if (!worker || booking.seat.outcome !== "worked" || week >= THIS_WEEK) continue;
      const { client } = placeOf(schedule, booking.shift.id);
      const byClient = perWeek.get(week) ?? new Map<string, Margin[]>();
      byClient.set(client.id, [...(byClient.get(client.id) ?? []), seatMargin(booking.shift, worker, client, earlierThan(booking, own))]);
      perWeek.set(week, byClient);
    }
  }

  const weekStart = askedWeek && perWeek.has(askedWeek) ? askedWeek : LAST_CLOSED_WEEK;
  const selected = perWeek.get(weekStart) ?? new Map<string, Margin[]>();
  const row = (items: Margin[]) => {
    const total = addMargins(items);
    return { ...total, share: marginShare(total) };
  };
  return {
    weekStart,
    target: MARGIN_TARGET,
    weeks: [...perWeek].sort(([a], [b]) => a.localeCompare(b)).map(([week, byClient]) => ({ weekStart: week, ...row([...byClient.values()].flat()) })),
    clients: schedule.clients.filter((c) => selected.has(c.id)).map((c) => ({ id: c.id, name: c.name, ...row(selected.get(c.id)!) })),
    total: row([...selected.values()].flat()),
  };
}
export type MarginView = ReturnType<typeof marginView>;

/** Only hours the client has approved go to payroll. */
export function payrollRows(schedule: Schedule, weekStart: LocalDate): PayrollRow[] {
  if (weekStart >= THIS_WEEK) throw new AppError(409, "This week is still open");
  const rows: PayrollRow[] = [];
  for (const [workerId, own] of bookingsByWorker(schedule.shifts)) {
    const minutes = weekMinutes(own.filter((b) => b.seat.hoursApproved).map((b) => b.shift), weekStart);
    if (minutes) rows.push({ worker: workerName(schedule, workerId), regularMinutes: Math.min(minutes, WEEK_LIMIT), overtimeMinutes: Math.max(0, minutes - WEEK_LIMIT) });
  }
  return rows.sort((a, b) => a.worker.localeCompare(b.worker));
}

/** What a client's supervisor sees: own sites, names and hours. No pay, rates or margin, and no ranking. */
export function clientDayView(schedule: Schedule, siteIds: string[], date: LocalDate) {
  const own = schedule.shifts.filter((s) => siteIds.includes(s.siteId));
  const waiting = own.filter((s) => dateOf(s.startsAt) <= TODAY && s.seats.some((seat) => seat.outcome === "worked" && !seat.hoursApproved));
  const days = [...new Set(waiting.map((s) => dateOf(s.startsAt)))].sort();
  return {
    site: schedule.sites.filter((s) => siteIds.includes(s.id)).map((s) => s.name).join(", "),
    date,
    shifts: own
      .filter((s) => dateOf(s.startsAt) === date)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
      .map((s) => ({ id: s.id, roleId: s.role, role: ROLES[s.role].name, startsAt: s.startsAt, endsAt: s.endsAt, people: s.seats.map((seat) => seat.workerId && workerName(schedule, seat.workerId)) })),
    hoursToApprove: days.map((day) => ({
      date: day,
      people: waiting
        .filter((s) => dateOf(s.startsAt) === day)
        .flatMap((s) => s.seats.filter((seat) => seat.outcome === "worked" && !seat.hoursApproved).map((seat) => ({ id: seat.id, name: workerName(schedule, seat.workerId!), role: ROLES[s.role].name, startsAt: s.startsAt, endsAt: s.endsAt, minutes: paidMinutes(s) }))),
    })),
  };
}
export type ClientDayView = ReturnType<typeof clientDayView>;
