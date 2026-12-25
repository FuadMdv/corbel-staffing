import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { beforeAll, describe, expect, it } from "vitest";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const RECRUITER = id(1);
const SUPERVISOR = id(2);
const WORKER_USER = id(3);
const [CLIENT, OTHER_CLIENT, SITE, OTHER_SITE, ANA, BO, SHIFT, OTHER_SHIFT, SEAT, SEAT_2, OTHER_SEAT] = Array.from({ length: 11 }, (_, i) => id(i + 10));
const [OFFER_ANA, OFFER_BO, OFFER_ANA_OTHER, OFFER_QUEUED] = [id(31), id(32), id(33), id(34)];

let db: PGlite;

/** Runs a query the way Supabase does for a signed-in person. */
async function as(userId: string, sql: string) {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role authenticated; set local test.uid = '${userId}';`);
    return (await tx.query<Record<string, unknown>>(sql)).rows;
  });
}
const rows = async (sql: string) => (await db.query<Record<string, unknown>>(sql)).rows;

beforeAll(async () => {
  db = await PGlite.create({ extensions: { btree_gist } });
  // Stand-ins for what Supabase brings along.
  await db.exec(`create role authenticated; create schema auth; grant usage on schema auth to authenticated;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;`);
  await db.exec(readFileSync(new URL("../supabase/migrations/0001_corbel.sql", import.meta.url), "utf8"));
  await db.exec(`
    insert into clients (id, name, contact_name, contact_email) values ('${CLIENT}', 'Cold', 'P', 'p@cold.example'), ('${OTHER_CLIENT}', 'Bakery', 'O', 'o@bakery.example');
    insert into client_rates values ('${CLIENT}', 'forklift', 3000, 2000);
    insert into sites (id, client_id, name, district, east_miles, north_miles) values ('${SITE}', '${CLIENT}', 'Cold', 'Conley', 0, 0), ('${OTHER_SITE}', '${OTHER_CLIENT}', 'Bakery', 'Austell', 0, 0);
    insert into workers values ('${ANA}', 'Ana', 'Conley'), ('${BO}', 'Bo', 'Tucker');
    insert into worker_pay_floors values ('${ANA}', 'forklift', 2100), ('${BO}', 'forklift', 2300);
    insert into profiles values ('${RECRUITER}', 'recruiter', null), ('${SUPERVISOR}', 'client', null), ('${WORKER_USER}', 'worker', '${ANA}');
    insert into supervisor_sites values ('${SUPERVISOR}', '${SITE}');
    insert into shifts (id, site_id, role, period) values
      ('${SHIFT}', '${SITE}', 'forklift', '[2026-12-17 06:00, 2026-12-17 14:30)'),
      ('${OTHER_SHIFT}', '${OTHER_SITE}', 'line', '[2026-12-17 14:00, 2026-12-17 22:30)');
    insert into seats (id, shift_id, period) select s.id::uuid, s.shift::uuid, shifts.period
      from (values ('${SEAT}', '${SHIFT}'), ('${SEAT_2}', '${SHIFT}'), ('${OTHER_SEAT}', '${OTHER_SHIFT}')) s(id, shift) join shifts on shifts.id = s.shift::uuid;
    insert into offers (id, seat_id, worker_id, position, status, sent_at) values
      ('${OFFER_ANA}', '${SEAT}', '${ANA}', 1, 'sent', '2026-12-16 17:00'), ('${OFFER_BO}', '${SEAT}', '${BO}', 2, 'sent', '2026-12-16 17:10'),
      ('${OFFER_ANA_OTHER}', '${OTHER_SEAT}', '${ANA}', 1, 'sent', '2026-12-16 17:00'), ('${OFFER_QUEUED}', '${SEAT_2}', '${ANA}', 1, 'queued', null);`);
});

describe("taking a seat", () => {
  const take = async (offer: string) => (await rows(`select take_seat('${offer}', '2026-12-16 17:12') as won`))[0].won;

  it("lets only the first yes win", async () => {
    expect(await Promise.all([take(OFFER_ANA), take(OFFER_BO)])).toEqual([true, false]);
    expect((await rows(`select worker_id from seats where id = '${SEAT}'`))[0].worker_id).toBe(ANA);
    expect((await rows(`select status from offers where id = '${OFFER_BO}'`))[0].status).toBe("closed");
  });

  it("answers the same yes twice without a change", async () => expect(await take(OFFER_ANA)).toBe(true));

  it("never books one person for two shifts that overlap", async () => {
    expect(await take(OFFER_ANA_OTHER)).toBe(false);
    await expect(db.exec(`update seats set worker_id = '${ANA}' where id = '${OTHER_SEAT}'`)).rejects.toThrow(/one_place_at_a_time/);
  });

  it("is not open to signed-in people directly", async () => {
    await expect(as(WORKER_USER, `select take_seat('${OFFER_ANA}', now()::timestamp)`)).rejects.toThrow(/permission denied/);
  });
});

describe("row level security", () => {
  it("shows bill rates to staff only", async () => {
    expect(await as(RECRUITER, "select * from client_rates")).toHaveLength(1);
    for (const user of [SUPERVISOR, WORKER_USER, id(99)]) expect(await as(user, "select * from client_rates")).toEqual([]);
  });

  it("shows a worker their own agreed pay, and nobody else's", async () => {
    expect(await as(RECRUITER, "select * from worker_pay_floors")).toHaveLength(2);
    expect(await as(WORKER_USER, "select worker_id, pay_cents from worker_pay_floors")).toEqual([{ worker_id: ANA, pay_cents: 2100 }]);
    for (const user of [SUPERVISOR, id(99)]) expect(await as(user, "select * from worker_pay_floors")).toEqual([]);
  });

  it("tells a worker the hourly pay of an offer sent to them, and of no other offer", async () => {
    const payFor = async (user: string, offer: string) => (await as(user, `select my_offer_pay('${offer}') as cents`))[0].cents;
    expect(await payFor(WORKER_USER, OFFER_ANA)).toBe(2100);
    expect(await payFor(WORKER_USER, OFFER_BO)).toBeNull();
    expect(await payFor(WORKER_USER, OFFER_QUEUED)).toBeNull();
    expect(await payFor(SUPERVISOR, OFFER_ANA)).toBeNull();
  });

  it("shows a supervisor only their own site and the people there", async () => {
    expect(await as(SUPERVISOR, "select id from sites")).toEqual([{ id: SITE }]);
    expect(await as(SUPERVISOR, "select id from shifts")).toEqual([{ id: SHIFT }]);
    expect(await as(SUPERVISOR, "select name from workers")).toEqual([{ name: "Ana" }]);
    for (const table of ["offers", "orders", "worker_details", "worker_ratings", "do_not_return"]) expect(await as(SUPERVISOR, `select * from ${table}`)).toEqual([]);
  });

  it("shows a worker only offers that were sent to them", async () => {
    const offers = await as(WORKER_USER, "select id from offers order by id");
    expect(offers).toEqual([{ id: OFFER_ANA }, { id: OFFER_ANA_OTHER }]);
    expect(await as(WORKER_USER, "select name from workers")).toEqual([{ name: "Ana" }]);
  });

  it("lets a supervisor approve hours only at their own site and change nothing else", async () => {
    await db.exec(`update seats set outcome = 'worked' where id = '${SEAT}'`);
    expect(await as(SUPERVISOR, `select approve_hours('${SITE}', '2026-12-17') as n`)).toEqual([{ n: 1 }]);
    await expect(as(SUPERVISOR, `select approve_hours('${OTHER_SITE}', '2026-12-17')`)).rejects.toThrow(/not your site/);
    await as(SUPERVISOR, `update seats set worker_id = null where id = '${SEAT}'`);
    expect((await rows(`select worker_id from seats where id = '${SEAT}'`))[0].worker_id).toBe(ANA);
  });
});
