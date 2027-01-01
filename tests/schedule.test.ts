import { beforeEach, describe, expect, it } from "vitest";
import { createMemoryStore, type Store } from "@/data/store";
import { bookingsByWorker, checkPerson } from "@/lib/candidates";
import { now, TODAY, TOMORROW } from "@/lib/clock";
import { rateFor, seatMargin } from "@/lib/margin";
import { sieve } from "@/lib/sieve";
import { boardView, matchView, seatView } from "@/server/board";
import { clientDayView, clientsView, marginView, payrollRows, workersView } from "@/server/company";
import { answerAsStaff, answerAsWorker, offerView, releaseSeat, startOffers } from "@/server/offers";
import { confirmOrder, ordersView } from "@/server/orders";
import { loadSchedule, maps, placeOf } from "@/server/schedule";

let store: Store;
beforeEach(() => {
  store = createMemoryStore();
});
const board = async (day = TOMORROW) => boardView(await loadSchedule(store), day, "manager");
const seat = async (id: string) => seatView(await loadSchedule(store), id);
const MONEY_WORDS = /pay|bill|rate|margin|burden|cents|score/i;
/** Every key in an answer, at any depth. */
const keysOf = (value: unknown): string[] =>
  value && typeof value === "object" ? Object.entries(value).flatMap(([key, inner]) => [...(Array.isArray(value) ? [] : [key]), ...keysOf(inner)]) : [];

describe("sample data", () => {
  it("has 46 seats tomorrow, 39 filled", async () => {
    expect((await board()).figures).toEqual({ seats: 46, filled: 39, open: 7, asked: 1 });
  });

  it("follows the app's own rules in every booked seat", async () => {
    const schedule = await loadSchedule(store);
    const bookings = bookingsByWorker(schedule.shifts);
    for (const worker of schedule.workers) {
      const own = bookings.get(worker.id) ?? [];
      for (const booking of own) {
        const others = own.filter((b) => b !== booking);
        const { blocks } = checkPerson(placeOf(schedule, booking.shift.id), { worker, bookings: others }, maps);
        expect(blocks.map((b) => `${worker.name} ${booking.shift.id}: ${b.reason}`)).toEqual([]);
      }
    }
  });
});

describe("board", () => {
  it("opens with the first empty seat nobody was asked about", async () => {
    const { shifts, firstOpenSeatId } = await board();
    const [firstOpen] = shifts.flatMap((s) => s.seats).filter((s) => !s.worker && s.state === "open");
    expect(firstOpenSeatId).toBe(firstOpen.id);
  });

  it("adds a person's margin to the day when they say yes", async () => {
    const before = await board();
    const seatId = before.firstOpenSeatId!;
    const [best] = (await seat(seatId)).candidates;
    await startOffers(store, seatId);
    await answerAsStaff(store, (await seat(seatId)).offers[0].id, "yes");
    expect((await board()).margin!.amount - before.margin!.amount).toBe(best.margin.margin);
  });

  it("does not give the margin of the day to a recruiter", async () => {
    expect(boardView(await loadSchedule(store), TOMORROW, "recruiter").margin).toBeNull();
  });

  it("names the person who wrote back on the seat they were asked about", async () => {
    const replied = (await board()).shifts.flatMap((s) => s.seats).filter((s) => s.state === "reply");
    expect(replied).toHaveLength(1);
    const offer = (await seat(replied[0].id)).offers.find((o) => o.reply)!;
    expect(replied[0].asked).toBe(offer.name);
    expect(offer.reply?.reading?.summary).toBe("Can work Thursday, but needs a ride.");
  });

  it("puts the asked person into the seat before they answer", async () => {
    const seatId = (await board()).firstOpenSeatId!;
    const [best] = (await seat(seatId)).candidates;
    await startOffers(store, seatId);
    expect((await board()).shifts.flatMap((s) => s.seats).find((s) => s.id === seatId)).toMatchObject({ worker: null, state: "asking", asked: best.name });
  });
});

describe("offers", () => {
  it("asks the top five and fills the seat with the first yes", async () => {
    const seatId = (await board()).firstOpenSeatId!;
    const top = (await seat(seatId)).candidates.slice(0, 5).map((c) => c.name);
    await startOffers(store, seatId);
    const asking = await seat(seatId);
    expect(asking.offers.map((o) => o.name)).toEqual(top);
    expect(asking.offers.map((o) => o.status)).toEqual(["sent", "queued", "queued", "queued", "queued"]);
    await expect(startOffers(store, seatId)).rejects.toThrow("already being asked");

    await answerAsStaff(store, asking.offers[0].id, "yes");
    expect((await seat(seatId)).worker?.name).toBe(top[0]);
    expect((await board()).figures.filled).toBe(40);
  });

  it("asks the person the recruiter picked first, then the best of the rest", async () => {
    const seatId = (await board()).firstOpenSeatId!;
    const { candidates } = await seat(seatId);
    await startOffers(store, seatId, candidates[2].id);
    expect((await seat(seatId)).offers.slice(0, 3).map((o) => o.name)).toEqual([2, 0, 1].map((i) => candidates[i].name));
  });

  it("does not ask a person who may not take the shift", async () => {
    const seatId = (await board()).firstOpenSeatId!;
    const { excluded } = await seat(seatId);
    await expect(startOffers(store, seatId, excluded[0].id)).rejects.toThrow("can no longer take");
  });

  it("gives the seat to one of two people who say yes at the same moment", async () => {
    const waiting = (await store.offers()).filter((o) => o.status === "sent");
    expect(waiting.length).toBeGreaterThan(1);
    const answers = await Promise.allSettled(waiting.slice(0, 2).map((o) => answerAsWorker(store, o.token, "yes")));
    expect(answers.map((a) => a.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect((await store.offers()).filter((o) => o.status === "accepted")).toHaveLength(1);
  });

  it("accepts the same yes twice", async () => {
    const [offer] = (await store.offers()).filter((o) => o.status === "sent");
    await answerAsWorker(store, offer.token, "yes");
    await expect(answerAsWorker(store, offer.token, "yes")).resolves.toBeUndefined();
  });

  it("checks the rules again at the moment of the yes", async () => {
    const [offer] = (await store.offers()).filter((o) => o.status === "sent");
    await store.addDoNotReturn("fennick", { workerId: offer.workerId, reason: "New entry", since: TODAY });
    await expect(answerAsWorker(store, offer.token, "yes")).rejects.toThrow("no longer fits");
  });

  it("asks the next person at once after a no, and does not offer the shift to the first one again", async () => {
    const seatId = (await board()).firstOpenSeatId!;
    await startOffers(store, seatId);
    const [first] = (await seat(seatId)).offers;
    await answerAsStaff(store, first.id, "no");
    const after = await seat(seatId);
    expect(after.offers.slice(0, 2).map((o) => o.status)).toEqual(["declined", "sent"]);
    expect(after.excluded.find((p) => p.name === first.name)?.reasons).toContain("Said no to this shift");
  });

  it("opens a seat again when somebody is taken off", async () => {
    const filled = (await board()).shifts[0].seats.find((s) => s.worker)!;
    await releaseSeat(store, filled.id);
    expect((await board()).figures.open).toBe(8);
  });

  it("does not show a page for an offer that was not sent", async () => {
    const queued = (await store.offers()).find((o) => o.status === "queued")!;
    const schedule = await loadSchedule(store);
    expect(() => offerView(schedule, queued.token)).toThrow("could not find");
  });
});

describe("what leaves the server", () => {
  it("gives a worker their own pay and no other money figure", async () => {
    const sent = (await store.offers()).filter((o) => o.status === "sent");
    expect(sent.length).toBeGreaterThan(0);
    const schedule = await loadSchedule(store);
    for (const offer of sent) {
      const { pay, ...rest } = offerView(schedule, offer.token);
      expect(Object.keys(pay).sort()).toEqual(["hourly", "overtimeHourly", "overtimeMinutes", "total"]);
      expect(keysOf(rest).filter((key) => MONEY_WORDS.test(key))).toEqual([]);

      const { shift, client } = placeOf(schedule, offer.shiftId);
      const worker = schedule.workers.find((w) => w.id === offer.workerId)!;
      const inside = seatMargin(shift, worker, client, []);
      expect(pay).toMatchObject({ hourly: inside.payRate, total: inside.pay, overtimeMinutes: 0 });
      const secrets = [rateFor(client, shift.role).bill, inside.bill, inside.burden, inside.margin];
      expect(Object.values(pay).filter((value) => secrets.includes(value))).toEqual([]);
    }
  });

  it("shows the same pay before and after the yes", async () => {
    const [offer] = (await store.offers()).filter((o) => o.status === "sent");
    const before = offerView(await loadSchedule(store), offer.token).pay;
    await answerAsWorker(store, offer.token, "yes");
    expect(offerView(await loadSchedule(store), offer.token)).toMatchObject({ state: "yours", pay: before });
  });

  it("gives a client only their own site, without money figures", async () => {
    const view = clientDayView(await loadSchedule(store), ["redfern-forest-park"], TOMORROW);
    expect(keysOf(view).filter((key) => MONEY_WORDS.test(key))).toEqual([]);
    expect(view.shifts).toHaveLength(3);
    expect(view.site).toBe("Redfern, Forest Park");
  });
});

describe("orders", () => {
  it("does not confirm while a question is open, then adds the seats once", async () => {
    const order = (await ordersView(store)).orders.find((o) => o.id === "redfern-friday")!;
    await expect(confirmOrder(store, order.id, order.lines)).rejects.toThrow("questions are still open");
    const before = (await board("2026-12-18")).figures.seats;
    const answered = order.lines.map((line) => ({ ...line, siteId: "redfern-forest-park" }));
    await confirmOrder(store, order.id, answered);
    expect((await board("2026-12-18")).figures.seats).toBe(before + 6);
    await expect(confirmOrder(store, order.id, answered)).rejects.toThrow("already handled");
  });

  it("does not take a site of another client", async () => {
    const order = (await ordersView(store)).orders.find((o) => o.id === "redfern-friday")!;
    await expect(confirmOrder(store, order.id, order.lines.map((line) => ({ ...line, siteId: "fennick-austell" })))).rejects.toThrow("questions are still open");
  });
});

describe("company figures", () => {
  it("adds clients up to the week and keeps weeks the same when another one is opened", async () => {
    const schedule = await loadSchedule(store);
    const last = marginView(schedule, null);
    expect(last.weekStart).toBe("2026-12-07");
    expect(last.weeks).toHaveLength(8);
    expect(last.clients.reduce((sum, c) => sum + c.margin, 0)).toBe(last.total.margin);
    expect(last.total.margin).toBe(last.weeks.at(-1)!.margin);
    expect(last.total.bill - last.total.pay - last.total.overtimePremium - last.total.burden).toBe(last.total.margin);
    expect(marginView(schedule, "2026-10-19").weeks).toEqual(last.weeks);
  });

  it("pays the same hours that were billed in a closed week", async () => {
    const schedule = await loadSchedule(store);
    const paid = payrollRows(schedule, "2026-12-07").reduce((sum, r) => sum + r.regularMinutes + r.overtimeMinutes, 0);
    const { total } = marginView(schedule, "2026-12-07");
    expect(paid).toBe(total.minutes);
    expect(payrollRows(schedule, "2026-12-07").reduce((sum, r) => sum + r.overtimeMinutes, 0)).toBe(total.overtimeMinutes);
    expect(() => payrollRows(schedule, "2026-12-14")).toThrow("still open");
  });

  it("counts hours approved by the client only once", async () => {
    expect(await store.approveHours(["redfern-forest-park"], "2026-12-14", now())).toBeGreaterThan(0);
    expect(await store.approveHours(["redfern-forest-park"], "2026-12-14", now())).toBe(0);
  });

  it("counts everybody booked as worked when the shift is over, until the supervisor says somebody did not come", async () => {
    const day = "2026-12-17";
    const nextMorning = "2026-12-18T07:00";
    const before = await loadSchedule(store, nextMorning);
    const shifts = before.shifts.filter((s) => s.siteId === "redfern-forest-park" && s.startsAt.startsWith(day));
    const booked = shifts.flatMap((s) => s.seats).filter((s) => s.workerId);
    expect(booked.every((s) => s.outcome === "worked")).toBe(true);

    expect(await store.markNoShow(["fennick-austell"], booked[0].id, nextMorning)).toBe(false);
    expect(await store.markNoShow(["redfern-forest-park"], booked[0].id, nextMorning)).toBe(true);
    expect(await store.approveHours(["redfern-forest-park"], day, nextMorning)).toBe(booked.length - 1);
    expect(await store.markNoShow(["redfern-forest-park"], booked[1].id, nextMorning)).toBe(false);
  });

  it("counts a client's month from its days", async () => {
    for (const client of clientsView(await loadSchedule(store))) {
      for (const week of client.history) {
        expect(week.days.every((d) => d.filled <= d.seats)).toBe(true);
        expect(week.days.reduce((sum, d) => sum + d.seats - d.filled, 0)).toBe(week.ordered - week.filled);
      }
    }
  });

  it("accounts for everybody on file on the Match page", async () => {
    const schedule = await loadSchedule(store);
    const { openShifts } = matchView(schedule, null)!;
    expect(openShifts.length).toBeGreaterThan(0);
    for (const { seatId } of openShifts) {
      const { seat: open } = matchView(schedule, seatId)!;
      const steps = sieve(open.excluded);
      expect(steps.reduce((sum, step) => sum + step.people.length, 0) + open.candidates.length).toBe(schedule.workers.length);
    }
  });

  it("opens the first empty seat when the address names an unknown one", async () => {
    const schedule = await loadSchedule(store);
    expect(matchView(schedule, "no-such-seat")!.seat.id).toBe(boardView(schedule, TOMORROW, "manager").firstOpenSeatId);
  });

  it("marks cards that run out within a month", async () => {
    const { people } = workersView(await loadSchedule(store));
    const state = (name: string) => people.find((p) => p.name === name)!.cards[0].state;
    expect([state("Wes Holloway"), state("Simone Archer"), state("Marisol Acosta")]).toEqual(["expired", "soon", "valid"]);
  });
});
