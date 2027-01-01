import { randomUUID } from "node:crypto";
import { companyDatabase } from "@/company/database";
import { tableState } from "@/company/table-state";
import { settle } from "@/lib/attendance";
import type { Order, RequestLine } from "@/lib/orders";
import { database, postgresState, sharedStore } from "@/lib/shared-state";
import type { LocalDate, LocalTime } from "@/lib/time";
import type { Client, DoNotReturn, Offer, Reply, Shift, Site, Worker } from "@/lib/types";
import { companyTables } from "@/company/tables";
import { buildSeed } from "./seed";

/**
 * Everything the app reads or writes goes through here. The same rules work on data in memory, on the one row of the
 * public demo and on an agency's own tables from supabase/migrations.
 */
export interface Store {
  workers(): Promise<Worker[]>;
  clients(): Promise<Client[]>;
  sites(): Promise<Site[]>;
  shifts(): Promise<Shift[]>;
  offers(): Promise<Offer[]>;
  orders(): Promise<Order[]>;

  /** Replaces the queue of one seat with a newer state of the same offers, or adds a new queue. */
  /** Saves new offers, and queued ones whose turn has come. Returns only those: two people may look at the same moment. */
  saveOffers(offers: Offer[]): Promise<Offer[]>;
  /** Gives the seat to the person behind the offer and closes the other offers. False when the seat is taken or the person is busy. */
  takeSeat(offerId: string, at: LocalTime): Promise<boolean>;
  declineOffer(offerId: string, at: LocalTime): Promise<void>;
  saveReply(offerId: string, reply: Reply): Promise<void>;
  releaseSeat(seatId: string): Promise<void>;

  /** False when this order is here already. */
  addOrder(order: Order): Promise<boolean>;
  /** Turns a waiting order into shifts in one step. False when somebody else already handled it. */
  confirmOrder(orderId: string, lines: RequestLine[], shifts: Shift[]): Promise<boolean>;
  setOrderAside(orderId: string): Promise<boolean>;

  addDoNotReturn(clientId: string, entry: DoNotReturn): Promise<void>;
  removeDoNotReturn(clientId: string, workerId: string): Promise<void>;
  /** Marks worked hours as approved for one day at the given sites. Returns how many people it covered. */
  approveHours(siteIds: string[], date: LocalDate, at: LocalTime): Promise<number>;
  /** Records that somebody did not come. False once the hours are approved, or for a seat somewhere else. */
  markNoShow(siteIds: string[], seatId: string, at: LocalTime): Promise<boolean>;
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
    sites: async () => copy(data.sites),
    shifts: async () => copy(data.shifts),
    offers: async () => copy(data.offers),
    orders: async () => copy(data.orders),

    async saveOffers(offers) {
      const saved = offers.filter((offer) => {
        const index = data.offers.findIndex((o) => o.id === offer.id);
        if (index === -1) data.offers.push(copy(offer));
        else if (data.offers[index].status === "queued") data.offers[index] = copy(offer);
        else return false;
        return true;
      });
      return copy(saved);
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
      if (data.orders.some(({ id }) => id === order.id)) return false;
      data.orders.unshift(copy(order));
      return true;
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
    async approveHours(siteIds, date, at) {
      settle(data.shifts, at);
      const seats = data.shifts
        .filter((shift) => siteIds.includes(shift.siteId) && shift.startsAt.startsWith(date))
        .flatMap((shift) => shift.seats)
        .filter((seat) => seat.outcome === "worked" && !seat.hoursApproved);
      for (const seat of seats) seat.hoursApproved = true;
      return seats.length;
    },
    async markNoShow(siteIds, seatId, at) {
      settle(data.shifts, at);
      const seat = data.shifts.filter((shift) => siteIds.includes(shift.siteId)).flatMap((shift) => shift.seats).find((s) => s.id === seatId);
      if (seat?.outcome !== "worked" || seat.hoursApproved) return false;
      seat.outcome = "no-show";
      return true;
    },
  };
}

/** The methods that change nothing. */
export const READS = ["workers", "clients", "sites", "shifts", "offers", "orders"] as const;

function openStore(): Store {
  const [company, demo] = [companyDatabase(), database()];
  if (company) return sharedStore(tableState(company, companyTables), createMemoryStore, READS);
  return demo ? sharedStore(postgresState(demo, seed), createMemoryStore, READS) : createMemoryStore();
}

// Next loads pages and API routes as separate bundles; the global keeps them on one store.
const shared = globalThis as typeof globalThis & { corbelStore?: Store };
export const getStore = (): Store => (shared.corbelStore ??= openStore());
