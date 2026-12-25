import { randomUUID } from "node:crypto";
import type { Order, RequestLine } from "@/lib/orders";
import { database, postgresState, sharedStore } from "@/lib/shared-state";
import type { LocalDate, LocalTime } from "@/lib/time";
import type { Client, DoNotReturn, Offer, Reply, Shift, Site, Worker } from "@/lib/types";
import { SITES } from "./places";
import { buildSeed } from "./seed";

/**
 * Everything the app reads or writes goes through here. The memory version below runs without any keys.
 * For a real agency the same methods work on the tables in supabase/migrations.
 */
export interface Store {
  workers(): Promise<Worker[]>;
  clients(): Promise<Client[]>;
  sites(): Promise<Site[]>;
  shifts(): Promise<Shift[]>;
  offers(): Promise<Offer[]>;
  orders(): Promise<Order[]>;

  /** Replaces the queue of one seat with a newer state of the same offers, or adds a new queue. */
  saveOffers(offers: Offer[]): Promise<void>;
  /** Gives the seat to the person behind the offer and closes the other offers. False when the seat is taken or the person is busy. */
  takeSeat(offerId: string, at: LocalTime): Promise<boolean>;
  declineOffer(offerId: string, at: LocalTime): Promise<void>;
  saveReply(offerId: string, reply: Reply): Promise<void>;
  releaseSeat(seatId: string): Promise<void>;

  addOrder(order: Order): Promise<void>;
  /** Turns a waiting order into shifts in one step. False when somebody else already handled it. */
  confirmOrder(orderId: string, lines: RequestLine[], shifts: Shift[]): Promise<boolean>;
  setOrderAside(orderId: string): Promise<boolean>;

  addDoNotReturn(clientId: string, entry: DoNotReturn): Promise<void>;
  removeDoNotReturn(clientId: string, workerId: string): Promise<void>;
  /** Marks worked hours as approved for one day at the given sites. Returns how many people it covered. */
  approveHours(siteIds: string[], date: LocalDate): Promise<number>;
}

const seed = () => buildSeed(randomUUID);

export function createMemoryStore(data = seed()): Store {
  const copy = <T>(value: T) => structuredClone(value);
  const offerById = (id: string) => data.offers.find((offer) => offer.id === id);
  const seatById = (id: string) => data.shifts.flatMap((shift) => shift.seats).find((seat) => seat.id === id);
  const isBusy = (workerId: string, { startsAt, endsAt }: Shift) =>
    data.shifts.some((s) => s.startsAt < endsAt && s.endsAt > startsAt && s.seats.some((seat) => seat.workerId === workerId));
  const waitingOrder = (id: string) => data.orders.find((order) => order.id === id && order.status === "waiting");
  const clientById = (id: string) => data.clients.find((client) => client.id === id);

  // Each method runs without a pause inside, so two requests can never both see the same free seat.
  return {
    workers: async () => copy(data.workers),
    clients: async () => copy(data.clients),
    sites: async () => copy(SITES),
    shifts: async () => copy(data.shifts),
    offers: async () => copy(data.offers),
    orders: async () => copy(data.orders),

    async saveOffers(offers) {
      for (const offer of offers) {
        const index = data.offers.findIndex((o) => o.id === offer.id);
        if (index === -1) data.offers.push(copy(offer));
        else data.offers[index] = copy(offer);
      }
    },
    async takeSeat(offerId, at) {
      const offer = offerById(offerId);
      const shift = offer && data.shifts.find((s) => s.id === offer.shiftId);
      const seat = offer && seatById(offer.seatId);
      if (!offer || !shift || !seat || seat.workerId || offer.status !== "sent" || isBusy(offer.workerId, shift)) return false;
      seat.workerId = offer.workerId;
      for (const other of data.offers.filter((o) => o.seatId === seat.id && (o.status === "sent" || o.status === "queued"))) other.status = "closed";
      offer.status = "accepted";
      offer.answeredAt = at;
      return true;
    },
    async declineOffer(offerId, at) {
      const offer = offerById(offerId);
      if (offer?.status === "sent") Object.assign(offer, { status: "declined", answeredAt: at });
    },
    async saveReply(offerId, reply) {
      const offer = offerById(offerId);
      if (offer) offer.reply = copy(reply);
    },
    async releaseSeat(seatId) {
      const seat = seatById(seatId);
      if (!seat || seat.outcome !== "planned") return;
      seat.workerId = null;
      for (const offer of data.offers.filter((o) => o.seatId === seatId && o.status === "accepted")) offer.status = "closed";
    },

    async addOrder(order) {
      data.orders.unshift(copy(order));
    },
    async confirmOrder(orderId, lines, shifts) {
      const order = waitingOrder(orderId);
      if (!order) return false;
      Object.assign(order, { status: "confirmed", lines: copy(lines) });
      data.shifts.push(...copy(shifts));
      return true;
    },
    async setOrderAside(orderId) {
      const order = waitingOrder(orderId);
      if (order) order.status = "set aside";
      return Boolean(order);
    },

    async addDoNotReturn(clientId, entry) {
      const client = clientById(clientId);
      if (client && !client.doNotReturn.some((e) => e.workerId === entry.workerId)) client.doNotReturn.push(copy(entry));
    },
    async removeDoNotReturn(clientId, workerId) {
      const client = clientById(clientId);
      if (client) client.doNotReturn = client.doNotReturn.filter((e) => e.workerId !== workerId);
    },
    async approveHours(siteIds, date) {
      const seats = data.shifts
        .filter((shift) => siteIds.includes(shift.siteId) && shift.startsAt.startsWith(date))
        .flatMap((shift) => shift.seats)
        .filter((seat) => seat.outcome === "worked" && !seat.hoursApproved);
      for (const seat of seats) seat.hoursApproved = true;
      return seats.length;
    },
  };
}

function openStore(): Store {
  const db = database();
  if (!db) return createMemoryStore();
  return sharedStore(postgresState(db, seed), createMemoryStore, ["workers", "clients", "sites", "shifts", "offers", "orders"]);
}

// Next loads pages and API routes as separate bundles; the global keeps them on one store.
const shared = globalThis as typeof globalThis & { corbelStore?: Store };
export const getStore = (): Store => (shared.corbelStore ??= openStore());
