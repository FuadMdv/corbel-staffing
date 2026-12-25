import { fromMinutes, toMinutes, type LocalTime } from "./time";
import type { Offer } from "./types";

/** How long one person has before the next one is asked too. */
export const WAIT_MINUTES = 10;
export const CASCADE_SIZE = 5;

type NewOffer = { seatId: string; shiftId: string; workerIds: string[]; newId: () => string };

/** One queue per open seat, in ranking order. Nobody has been texted yet. */
export const queueOffers = ({ seatId, shiftId, workerIds, newId }: NewOffer): Offer[] =>
  workerIds.slice(0, CASCADE_SIZE).map((workerId, i) => ({
    id: newId(),
    token: newId(),
    seatId,
    shiftId,
    workerId,
    position: i + 1,
    status: "queued",
    sentAt: null,
    answeredAt: null,
    reply: null,
  }));

/** When the next person gets a text: at once after a "no", otherwise when the wait is over. Null when nobody is left. */
export function nextSendTime(offers: Offer[], startedAt: LocalTime): LocalTime | null {
  if (offers.some((o) => o.status === "accepted") || !offers.some((o) => o.status === "queued")) return null;
  const last = offers.filter((o) => o.sentAt).sort((a, b) => b.position - a.position)[0];
  if (!last) return startedAt;
  return last.status === "declined" ? last.answeredAt : fromMinutes(toMinutes(last.sentAt!) + WAIT_MINUTES);
}

const sendNext = (offers: Offer[], sentAt: LocalTime): Offer[] => {
  const next = Math.min(...offers.filter((o) => o.status === "queued").map((o) => o.position));
  return offers.map((o) => (o.position === next ? { ...o, status: "sent", sentAt } : o));
};

/**
 * Brings a queue up to the given time. It can be called at any moment and as often as you like:
 * the send times come from the offers themselves, not from when somebody looked.
 * Earlier offers stay open, so a late "yes" still counts until the seat is taken.
 */
export function advance(offers: Offer[], now: LocalTime): Offer[] {
  let current = offers;
  for (let due = nextSendTime(current, now); due !== null && due <= now; due = nextSendTime(current, now)) {
    current = sendNext(current, due);
  }
  return current;
}

/** A recruiter does not want to wait: ask the next person now. */
export const skipAhead = (offers: Offer[], now: LocalTime) => (nextSendTime(offers, now) ? sendNext(offers, now) : offers);

export type AcceptResult = "accepted" | "already-yours" | "taken" | "closed";

/** What a "yes" to this offer means right now. The store repeats the check when it writes, so only one can win. */
export function judgeYes(offer: Offer, seatWorkerId: string | null, shiftStart: LocalTime, now: LocalTime): AcceptResult {
  if (offer.status === "accepted" && seatWorkerId === offer.workerId) return "already-yours";
  if (seatWorkerId) return "taken";
  if (offer.status !== "sent" || now >= shiftStart) return "closed";
  return "accepted";
}

export const isWaiting = (offers: Offer[]) => offers.some((o) => o.status === "sent" || o.status === "queued");
