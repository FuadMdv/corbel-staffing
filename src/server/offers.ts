import type { Store } from "@/data/store";
import { readReply } from "@/lib/ai";
import { mayCallClaude } from "@/lib/claude-limit";
import { bookingsByWorker, checkPerson, findCandidates } from "@/lib/candidates";
import { today } from "@/lib/clock";
import { paidMinutes } from "@/lib/hours";
import { ownPay } from "@/lib/margin";
import { advance, isWaiting, judgeYes, queueOffers, skipAhead } from "@/lib/offers";
import { ROLES } from "@/lib/roles";
import type { Offer } from "@/lib/types";
import { randomUUID } from "node:crypto";
import { AppError } from "./errors";
import { loadSchedule, maps, placeOf, seatOf, sendOffers, type Schedule } from "./schedule";

const queueOf = (schedule: Schedule, seatId: string) => schedule.offers.filter((o) => o.seatId === seatId && o.status !== "closed");

/** Asks up to five people for this seat, one after another: the person the recruiter picked first, then the best of the rest. */
export async function startOffers(store: Store, seatId: string, firstWorkerId?: string) {
  const schedule = await loadSchedule(store);
  const { seat, ...place } = seatOf(schedule, seatId);
  if (seat.workerId) throw new AppError(409, "This seat is already filled");
  if (place.shift.startsAt <= schedule.at) throw new AppError(409, "This shift has already started");
  if (isWaiting(queueOf(schedule, seatId))) throw new AppError(409, "People are already being asked about this seat");

  const { candidates } = findCandidates({ place, workers: schedule.workers, shifts: schedule.shifts, offers: schedule.offers, maps, today: today() });
  if (!candidates.length) throw new AppError(409, "Nobody can take this shift right now");
  const ranked = candidates.map((c) => c.worker.id);
  if (firstWorkerId && !ranked.includes(firstWorkerId)) throw new AppError(409, "This person can no longer take the shift");
  const workerIds = firstWorkerId ? [firstWorkerId, ...ranked.filter((id) => id !== firstWorkerId)] : ranked;
  const queue = queueOffers({ seatId, shiftId: place.shift.id, workerIds, newId: randomUUID });
  await sendOffers(store, schedule, advance(queue, schedule.at));
}

export async function askNextNow(store: Store, seatId: string) {
  const schedule = await loadSchedule(store);
  const queue = queueOf(schedule, seatId);
  const moved = skipAhead(queue, schedule.at).filter((offer, i) => offer !== queue[i]);
  if (!moved.length) throw new AppError(409, "There is nobody left to ask");
  await sendOffers(store, schedule, moved);
}

export async function releaseSeat(store: Store, seatId: string) {
  const schedule = await loadSchedule(store);
  const { shift } = seatOf(schedule, seatId);
  if (shift.startsAt <= schedule.at) throw new AppError(409, "This shift has already started");
  await store.releaseSeat(seatId);
}

/** Records a yes or no, from the worker's own page or from a recruiter who read the text. */
async function answer(store: Store, schedule: Schedule, offer: Offer, says: "yes" | "no") {
  const place = placeOf(schedule, offer.shiftId);
  if (says === "no") {
    if (offer.status !== "sent" && offer.status !== "declined") throw new AppError(409, "This offer is closed");
    await store.declineOffer(offer.id, schedule.at);
    // A no frees the next person at once.
    await loadSchedule(store, schedule.at);
    return;
  }

  const seat = place.shift.seats.find((s) => s.id === offer.seatId);
  const result = judgeYes(offer, seat?.workerId ?? null, place.shift.startsAt, schedule.at);
  if (result === "already-yours") return;
  if (result === "taken") throw new AppError(409, "Someone else has just taken this shift");
  if (result === "closed") throw new AppError(409, "This offer is closed");

  // Things may have changed since the text was sent: another shift, a longer week, a new do-not-return entry.
  const worker = schedule.workers.find((w) => w.id === offer.workerId);
  const bookings = bookingsByWorker(schedule.shifts).get(offer.workerId) ?? [];
  if (!worker || checkPerson(place, { worker, bookings }, maps).blocks.length) throw new AppError(409, "This shift no longer fits the schedule. Please talk to your recruiter");
  if (!(await store.takeSeat(offer.id, schedule.at))) throw new AppError(409, "Someone else has just taken this shift");
}

export async function answerAsStaff(store: Store, offerId: string, says: "yes" | "no") {
  const schedule = await loadSchedule(store);
  const offer = schedule.offers.find((o) => o.id === offerId);
  if (!offer) throw new AppError(404, "We could not find this offer");
  await answer(store, schedule, offer, says);
}

function offerByToken(schedule: Schedule, token: string): Offer {
  const offer = schedule.offers.find((o) => o.token === token && o.sentAt);
  if (!offer) throw new AppError(404, "We could not find this offer");
  return offer;
}

export async function answerAsWorker(store: Store, token: string, says: "yes" | "no") {
  const schedule = await loadSchedule(store);
  await answer(store, schedule, offerByToken(schedule, token), says);
}

/** Saves the worker's own words. AI may add a hint, but only a recruiter turns them into a yes or no. */
export async function messageFromWorker(store: Store, token: string, text: string) {
  const schedule = await loadSchedule(store);
  const offer = offerByToken(schedule, token);
  if (offer.status !== "sent") throw new AppError(409, "This offer is closed");
  await store.saveReply(offer.id, { text, receivedAt: schedule.at, reading: null });
  if (!(await mayCallClaude())) return;
  try {
    await store.saveReply(offer.id, { text, receivedAt: schedule.at, reading: await readReply(text) });
  } catch (error) {
    // The recruiter still sees the original text, so nothing is lost.
    console.error("Could not read a reply", error);
  }
}

/** The worker's page. It has this person's own pay. Bill rate, margin, taxes and other people's pay never leave the server. */
export function offerView(schedule: Schedule, token: string) {
  const offer = offerByToken(schedule, token);
  const place = placeOf(schedule, offer.shiftId);
  const { shift, site, client } = place;
  const worker = schedule.workers.find((w) => w.id === offer.workerId)!;
  // After a yes this shift is booked too, and it must not count against itself.
  const otherBookings = (bookingsByWorker(schedule.shifts).get(worker.id) ?? []).filter((b) => b.shift.id !== shift.id);
  const { booked, driveMinutes } = checkPerson(place, { worker, bookings: otherBookings }, maps);
  const taken = shift.seats.find((s) => s.id === offer.seatId)?.workerId;
  const isOver = shift.startsAt <= schedule.at;
  const state =
    offer.status === "accepted" ? "yours" : offer.status === "declined" ? "declined" : offer.status === "sent" && !taken && !isOver ? "open" : "closed";
  return {
    firstName: worker.name.split(" ")[0],
    role: ROLES[shift.role].name,
    site: site.name,
    district: site.district,
    startsAt: shift.startsAt,
    endsAt: shift.endsAt,
    workMinutes: paidMinutes(shift),
    breakMinutes: shift.breakMinutes,
    driveMinutes,
    pay: ownPay(shift, worker, client, booked),
    bring: site.bring,
    state: state as "open" | "yours" | "declined" | "closed",
    message: offer.reply?.text ?? null,
  };
}
export type OfferView = ReturnType<typeof offerView>;
