import { estimatedMaps } from "@/adapters/maps";
import { currentSms } from "@/adapters/sms";
import type { Store } from "@/data/store";
import { settle } from "@/lib/attendance";
import type { Place } from "@/lib/candidates";
import { now } from "@/lib/clock";
import { advance } from "@/lib/offers";
import { ROLES } from "@/lib/roles";
import { clockText, dateOf, longDate, type LocalTime } from "@/lib/time";
import type { Client, Offer, Shift, Site, Worker } from "@/lib/types";
import { AppError } from "./errors";

export const maps = estimatedMaps;

/** Everything about the schedule at one moment, with waiting offers brought up to date. */
export type Schedule = { at: LocalTime; workers: Worker[]; clients: Client[]; sites: Site[]; shifts: Shift[]; offers: Offer[] };

export async function loadSchedule(store: Store, at: LocalTime = now()): Promise<Schedule> {
  const [workers, clients, sites, shifts, saved] = await Promise.all([store.workers(), store.clients(), store.sites(), store.shifts(), store.offers()]);
  settle(shifts, at);
  const seatIds = [...new Set(saved.filter((o) => o.status === "queued").map((o) => o.seatId))];
  const moved = seatIds.flatMap((seatId) => {
    const queue = saved.filter((o) => o.seatId === seatId);
    return advance(queue, at).filter((offer, i) => offer !== queue[i]);
  });
  const offers = saved.map((offer) => moved.find((m) => m.id === offer.id) ?? offer);
  const schedule = { at, workers, clients, sites, shifts, offers };
  if (moved.length) await sendOffers(store, schedule, moved);
  return schedule;
}

/** Saves offers that were just sent and texts each person their own link. */
export async function sendOffers(store: Store, schedule: Schedule, offers: Offer[]) {
  const saved = await store.saveOffers(offers);
  for (const offer of saved.filter((o) => o.status === "sent")) {
    const { shift, site } = placeOf(schedule, offer.shiftId);
    const text = `Corbel Staffing: ${ROLES[shift.role].name} at ${site.name}, ${longDate(dateOf(shift.startsAt))}, ${clockText(shift.startsAt)}. Can you take it? Answer YES or NO, or open ${process.env.APP_URL ?? ""}/offer/${offer.token}`;
    try {
      await currentSms().send({ workerId: offer.workerId, text });
    } catch (error) {
      // One bad number must not stop the others. The next person is asked when the wait is over.
      console.error("Could not text an offer", error);
    }
  }
}

export function placeOf(schedule: Schedule, shiftId: string): Place {
  const shift = schedule.shifts.find((s) => s.id === shiftId);
  const site = schedule.sites.find((s) => s.id === shift?.siteId);
  const client = schedule.clients.find((c) => c.id === site?.clientId);
  if (!shift || !site || !client) throw new AppError(404, "This shift is no longer on the schedule");
  return { shift, site, client };
}

export function seatOf(schedule: Schedule, seatId: string) {
  const shift = schedule.shifts.find((s) => s.seats.some((seat) => seat.id === seatId));
  if (!shift) throw new AppError(404, "This seat is no longer on the schedule");
  return { ...placeOf(schedule, shift.id), seat: shift.seats.find((seat) => seat.id === seatId)! };
}

export const workerName = (schedule: Pick<Schedule, "workers">, id: string) => schedule.workers.find((w) => w.id === id)?.name ?? "Former worker";
