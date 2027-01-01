import { beforeAll, describe, expect, it } from "vitest";
import { endSession, saveAccount, signIn, staffOf } from "@/company/accounts";
import { uuidOf } from "@/company/ids";
import { tableState } from "@/company/table-state";
import { addExample, companyTables } from "@/company/tables";
import { createMemoryStore, READS } from "@/data/store";
import { now, TODAY, TOMORROW, tomorrow } from "@/lib/clock";
import { sharedStore, type Db } from "@/lib/shared-state";
import { boardView } from "@/server/board";
import { clientsView, marginView, workersView } from "@/server/company";
import { answerAsWorker, startOffers } from "@/server/offers";
import { confirmOrder, ordersView } from "@/server/orders";
import { loadSchedule } from "@/server/schedule";
import { openEmptyDatabase } from "./empty-database";

let db: Db;
const openStore = () => sharedStore(tableState(db, companyTables), createMemoryStore, READS);

beforeAll(async () => {
  db = await openEmptyDatabase();
  await addExample(db);
});

/** The same screens without ids, which are uuids in the tables and short words in the demo. */
const withoutIds = (value: unknown) => JSON.parse(JSON.stringify(value, (key, item) => (/^(id|.*Id)$/.test(key) ? undefined : item)));

describe("the agency's own tables", () => {
  it("show the same screens as the demo", async () => {
    const [tables, memory] = [await loadSchedule(openStore()), await loadSchedule(createMemoryStore())];
    expect(tomorrow()).toBe(TOMORROW);
    expect(withoutIds(boardView(tables, TOMORROW, "manager"))).toEqual(withoutIds(boardView(memory, TOMORROW, "manager")));
    expect(withoutIds(marginView(tables, null))).toEqual(withoutIds(marginView(memory, null)));
    expect(withoutIds(clientsView(tables))).toEqual(withoutIds(clientsView(memory)));
    expect(withoutIds(workersView(tables))).toEqual(withoutIds(workersView(memory)));
    expect(withoutIds(await ordersView(openStore()))).toEqual(withoutIds(await ordersView(createMemoryStore())));
  });

  it("carry an empty seat from the offer to a yes", async () => {
    const seatId = boardView(await loadSchedule(openStore()), TOMORROW, "manager").firstOpenSeatId!;
    await startOffers(openStore(), seatId);
    const sent = (await openStore().offers()).find((offer) => offer.seatId === seatId && offer.status === "sent")!;
    await answerAsWorker(openStore(), sent.token, "yes");
    expect(await db.query("select worker_id, outcome::text as outcome from seats where id = $1", [seatId])).toEqual([{ worker_id: sent.workerId, outcome: "planned" }]);
  });

  it("give a seat to one of two people who say yes at once", async () => {
    const waiting = (await openStore().offers()).filter((offer) => offer.status === "sent").slice(0, 2);
    expect(waiting).toHaveLength(2);
    const answers = await Promise.allSettled(waiting.map(({ token }) => answerAsWorker(openStore(), token, "yes")));
    expect(answers.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
  });

  it("turn an order into shifts once", async () => {
    const order = (await ordersView(openStore())).orders.find(({ lines, context }) => lines.some((line) => !line.siteId) && context.sites.length > 1)!;
    const lines = order.lines.map((line) => ({ ...line, siteId: line.siteId ?? order.context.sites[0].id }));
    await confirmOrder(openStore(), order.id, lines);
    await expect(confirmOrder(openStore(), order.id, lines)).rejects.toThrow("already handled");
    const [saved] = await db.query("select count(*)::int as shifts from shifts where order_id = $1", [order.id]);
    expect(saved.shifts).toBe(lines.length);
  });

  it("keep who did not come and which hours are approved", async () => {
    const siteIds = [uuidOf("redfern-forest-park")];
    const [seat] = (await openStore().shifts()).filter((s) => siteIds.includes(s.siteId) && s.startsAt.startsWith(TODAY)).flatMap((s) => s.seats).filter((s) => s.outcome === "worked");
    expect(await openStore().markNoShow(siteIds, seat.id, now())).toBe(true);
    expect(await openStore().approveHours(siteIds, TODAY, now())).toBeGreaterThan(0);
    expect(await db.query("select outcome::text as outcome, hours_approved from seats where id = $1", [seat.id])).toEqual([{ outcome: "no-show", hours_approved: false }]);
  });

  it("never let one person work in two places at a time, whoever asks", async () => {
    const taken = tableState(db, companyTables).change((data) => {
      const [first, second] = data.shifts.filter((shift) => shift.startsAt.startsWith(TOMORROW) && shift.seats.some((s) => s.workerId));
      second.seats[0].workerId = first.seats.find((s) => s.workerId)!.workerId;
    });
    await expect(taken).rejects.toThrow(/one_place_at_a_time/);
  });

  it("tell a supervisor's sites", async () => {
    await saveAccount(db, uuidOf("priya"), "priya@company.example", "a long test password");
    const person = await staffOf(db, await signIn(db, "priya@company.example", "a long test password"));
    expect(person).toMatchObject({ name: "Priya Nolan", role: "client", site_ids: [uuidOf("redfern-forest-park")] });
  });
});

describe("sign-in", () => {
  const PASSWORD = "a long test password";
  const EMAIL = "somebody@company.example";
  let staffId: string;
  beforeAll(async () => {
    staffId = String((await db.query("select user_id as id from profiles order by name limit 1"))[0].id);
    await saveAccount(db, staffId, "Somebody@Company.example", PASSWORD);
  });

  it("opens a session, keeps only its hash and ends it", async () => {
    const token = await signIn(db, EMAIL, PASSWORD);
    expect((await staffOf(db, token))?.id).toBe(staffId);
    expect(await db.query("select 1 from sessions where token_hash = $1", [token])).toEqual([]);
    await endSession(db, token);
    expect(await staffOf(db, token)).toBeNull();
  });

  it("answers the same to a wrong password and an unknown email, and refuses a short password", async () => {
    for (const email of [EMAIL, "nobody@company.example"]) await expect(signIn(db, email, "wrong")).rejects.toThrow("The email or the password is wrong.");
    await expect(saveAccount(db, staffId, EMAIL, "short")).rejects.toThrow(/12 characters/);
  });

  it("locks the account after five wrong tries, and a new password opens it and ends old sessions", async () => {
    const token = await signIn(db, EMAIL, PASSWORD);
    await Promise.allSettled(Array.from({ length: 8 }, () => signIn(db, EMAIL, "wrong")));
    await expect(signIn(db, EMAIL, PASSWORD)).rejects.toThrow(/Too many tries/);
    await saveAccount(db, staffId, EMAIL, PASSWORD);
    expect(await staffOf(db, token)).toBeNull();
    await signIn(db, EMAIL, PASSWORD);
  });
});
