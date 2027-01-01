import { SAMPLE_PEOPLE } from "@/data/accounts";
import { buildSeed, type Data } from "@/data/seed";
import { TIME_ZONE, TODAY, today } from "@/lib/clock";
import type { Order } from "@/lib/orders";
import type { Db } from "@/lib/shared-state";
import type { LocalTime } from "@/lib/time";
import type { Client, Offer, Seat, Shift, Site, Worker } from "@/lib/types";
import { moveDates } from "./example";
import { uuidOf, uuidOrNull } from "./ids";
import { fillTables, insertRows, type CompanyTables, type Row } from "./table-state";

/** Shift times have no time zone, in the tables as in the app: "2026-12-17T06:00". */
const wall = (time: unknown): LocalTime => String(time).replace(" ", "T").slice(0, 16);
const wallOrNull = (time: unknown) => (time === null ? null : wall(time));

/** The hours of a shift are one range, so Postgres itself refuses two shifts at once for the same person. */
const periodOf = ({ startsAt, endsAt }: Shift) => `["${startsAt}","${endsAt}")`;
const hoursOf = (period: unknown) => {
  const [startsAt, endsAt] = String(period).slice(1, -1).replaceAll('"', "").split(",").map(wall);
  return { startsAt, endsAt };
};

/** How the agency's data lies in the tables of supabase/migrations. */
export const companyTables: CompanyTables<Data> = {
  timeZone: TIME_ZONE,
  tables: [
    {
      name: "clients", key: ["id"],
      rows: ({ clients }) => clients.map(({ id, name, contact, paysOvertime }) => ({
        id: uuidOf(id), name, contact_name: contact.name, contact_email: contact.email, pays_overtime: paysOvertime,
      })),
    },
    {
      name: "client_rates", key: ["client_id", "role"],
      rows: ({ clients }) => clients.flatMap(({ id, rates }) => rates.map(({ role, bill, pay }) => ({ client_id: uuidOf(id), role, bill_cents: bill, pay_cents: pay }))),
    },
    {
      name: "sites", key: ["id"],
      rows: ({ sites }) => sites.map(({ id, clientId, name, district, spot, bring }) => ({
        id: uuidOf(id), client_id: uuidOf(clientId), name, district, east_miles: spot.east, north_miles: spot.north, bring,
      })),
    },
    { name: "workers", key: ["id"], rows: ({ workers }) => workers.map(({ id, name, district }) => ({ id: uuidOf(id), name, district })) },
    {
      name: "worker_details", key: ["worker_id"],
      rows: ({ workers }) => workers.map(({ id, spot, maxDriveMinutes }) => ({
        worker_id: uuidOf(id), east_miles: spot.east, north_miles: spot.north, max_drive_minutes: maxDriveMinutes,
      })),
    },
    {
      name: "worker_pay_floors", key: ["worker_id", "role"],
      rows: ({ workers }) => workers.flatMap(({ id, payFloors }) => Object.entries(payFloors).map(([role, pay]) => ({ worker_id: uuidOf(id), role, pay_cents: pay }))),
    },
    {
      name: "worker_ratings", key: ["worker_id", "client_id"],
      rows: ({ workers }) => workers.flatMap(({ id, ratings }) => Object.entries(ratings).map(([client, rating]) => ({ worker_id: uuidOf(id), client_id: uuidOf(client), rating }))),
    },
    {
      name: "certificates", key: ["worker_id", "kind"],
      rows: ({ workers }) => workers.flatMap(({ id, certificates }) => certificates.map((card) => ({ worker_id: uuidOf(id), kind: card.id, expires: card.expires }))),
    },
    {
      name: "do_not_return", key: ["client_id", "worker_id"],
      rows: ({ clients }) => clients.flatMap(({ id, doNotReturn }) => doNotReturn.map(({ workerId, reason, since }) => ({
        client_id: uuidOf(id), worker_id: uuidOf(workerId), reason, since,
      }))),
    },
    {
      // The app keeps the newest order first, the table the oldest.
      name: "orders", key: ["id"],
      rows: ({ orders }) => orders.toReversed().map((order) => ({
        id: uuidOf(order.id), client_id: uuidOf(order.clientId), sender: order.from, subject: order.subject, body: order.text, received_at: order.receivedAt,
        status: order.status, lines: order.lines.map((line) => ({ ...line, siteId: uuidOrNull(line.siteId) })), total_people: order.totalPeople, notes: order.notes,
      })),
    },
    {
      name: "shifts", key: ["id"],
      rows: ({ shifts }) => shifts.map((shift) => ({
        id: uuidOf(shift.id), site_id: uuidOf(shift.siteId), order_id: uuidOrNull(shift.orderId ?? null), role: shift.role, period: periodOf(shift), break_minutes: shift.breakMinutes,
      })),
    },
    {
      name: "seats", key: ["id"],
      rows: ({ shifts }) => shifts.flatMap((shift) => shift.seats.map((seat) => ({
        id: uuidOf(seat.id), shift_id: uuidOf(shift.id), period: periodOf(shift), worker_id: uuidOrNull(seat.workerId), outcome: seat.outcome, hours_approved: seat.hoursApproved,
      }))),
    },
    {
      name: "offers", key: ["id"],
      rows: ({ offers }) => offers.map((offer) => ({
        id: uuidOf(offer.id), token: uuidOf(offer.token), seat_id: uuidOf(offer.seatId), worker_id: uuidOf(offer.workerId), position: offer.position,
        status: offer.status, sent_at: offer.sentAt, answered_at: offer.answeredAt, reply: offer.reply,
      })),
    },
  ],

  open(rows) {
    const by = (table: string, column: string) => {
      const groups = Map.groupBy(rows[table], (row) => row[column]);
      return (id: unknown) => groups.get(id) ?? [];
    };
    const [ratesOf, unwantedAt] = [by("client_rates", "client_id"), by("do_not_return", "client_id")];
    const [detailsOf, floorsOf, ratingsOf, cardsOf] = [by("worker_details", "worker_id"), by("worker_pay_floors", "worker_id"), by("worker_ratings", "worker_id"), by("certificates", "worker_id")];
    const seatsOf = by("seats", "shift_id");
    const shiftOfSeat = new Map(rows.seats.map((seat) => [seat.id, seat.shift_id]));
    const spotOf = ({ east_miles, north_miles }: Row) => ({ east: east_miles, north: north_miles });

    return {
      clients: rows.clients.map((row) => ({
        id: row.id, name: row.name, contact: { name: row.contact_name, email: row.contact_email }, paysOvertime: row.pays_overtime,
        rates: ratesOf(row.id).map(({ role, bill_cents, pay_cents }) => ({ role, bill: bill_cents, pay: pay_cents })),
        doNotReturn: unwantedAt(row.id).map(({ worker_id, reason, since }) => ({ workerId: worker_id, reason, since })),
      })) as Client[],
      sites: rows.sites.map((row) => ({ id: row.id, clientId: row.client_id, name: row.name, district: row.district, spot: spotOf(row), bring: row.bring })) as Site[],
      workers: rows.workers.flatMap((row) => {
        const [details] = detailsOf(row.id);
        // Without an address nobody can tell how far a person drives, so they cannot be ranked yet.
        if (!details) return [];
        return [{
          id: row.id, name: row.name, district: row.district, spot: spotOf(details), maxDriveMinutes: details.max_drive_minutes,
          certificates: cardsOf(row.id).map(({ kind, expires }) => ({ id: kind, expires })),
          payFloors: Object.fromEntries(floorsOf(row.id).map(({ role, pay_cents }) => [role, pay_cents])),
          ratings: Object.fromEntries(ratingsOf(row.id).map(({ client_id, rating }) => [client_id, rating])),
        }];
      }) as Worker[],
      orders: rows.orders.map((row) => ({
        id: row.id, clientId: row.client_id, from: row.sender, subject: row.subject, text: row.body, receivedAt: wall(row.received_at),
        status: row.status, lines: row.lines, totalPeople: row.total_people, notes: row.notes,
      })).toReversed() as Order[],
      shifts: rows.shifts.map((row) => ({
        id: row.id, siteId: row.site_id, orderId: row.order_id ?? undefined, role: row.role, ...hoursOf(row.period), breakMinutes: row.break_minutes,
        seats: seatsOf(row.id).map((seat) => ({ id: seat.id, workerId: seat.worker_id, outcome: seat.outcome, hoursApproved: seat.hours_approved })) as Seat[],
      })) as Shift[],
      offers: rows.offers.map((row) => ({
        id: row.id, token: row.token, seatId: row.seat_id, shiftId: shiftOfSeat.get(row.seat_id), workerId: row.worker_id, position: row.position,
        status: row.status, sentAt: wallOrNull(row.sent_at), answeredAt: wallOrNull(row.answered_at), reply: row.reply,
      })) as Offer[],
    };
  },
};

export async function addExample(db: Db) {
  await fillTables(db, companyTables, moveDates(buildSeed(crypto.randomUUID.bind(crypto)), TODAY, today()));
  await insertRows(db.query, "profiles", SAMPLE_PEOPLE.map(({ id, name, title, role }) => ({ user_id: uuidOf(id), name, title, role })));
  await insertRows(db.query, "supervisor_sites", SAMPLE_PEOPLE.flatMap(({ id, siteIds }) => siteIds.map((site) => ({ user_id: uuidOf(id), site_id: uuidOf(site) }))));
}
