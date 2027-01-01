import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { twilioSignature, twilioSms } from "@/adapters/sms";
import { GET as runJob } from "@/app/api/cron/offers/route";
import { POST } from "@/app/api/incoming-text/route";
import { tableState } from "@/company/table-state";
import { addExample, companyTables } from "@/company/tables";
import { createMemoryStore, READS, type Store } from "@/data/store";
import { TOMORROW } from "@/lib/clock";
import { sharedStore, type Db } from "@/lib/shared-state";
import { boardView } from "@/server/board";
import { takeText } from "@/server/incoming-text";
import { startOffers } from "@/server/offers";
import { loadSchedule } from "@/server/schedule";
import { openEmptyDatabase } from "./empty-database";

const PHONE = "+15550100";
let db: Db;
let companyStore: Store;
vi.mock("@/company/database", () => ({ companyDatabase: () => db }));
vi.mock("@/data/store", async (original) => ({ ...(await original<object>()), getStore: () => companyStore }));

beforeAll(async () => {
  db = await openEmptyDatabase();
  await addExample(db);
  companyStore = sharedStore(tableState(db, companyTables), createMemoryStore, READS);
});
beforeEach(() => void vi.stubEnv("TWILIO_ACCOUNT_SID", "AC1").stubEnv("TWILIO_AUTH_TOKEN", "token").stubEnv("TWILIO_FROM", "+15550199").stubEnv("APP_URL", "https://staffing.example"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

/** Asks the first person about an empty seat, and returns that offer. */
async function askSomebody(store: Store) {
  const { firstOpenSeatId } = boardView(await loadSchedule(store), TOMORROW, "manager");
  await startOffers(store, firstOpenSeatId!);
  return (await store.offers()).find((offer) => offer.seatId === firstOpenSeatId && offer.status === "sent")!;
}
const offerNow = async (store: Store, id: string) => (await store.offers()).find((offer) => offer.id === id)!;

function textBack(body: string, { from = PHONE, token = "token" } = {}) {
  const fields = { Body: body, From: from };
  const signature = twilioSignature(token, "https://staffing.example/api/incoming-text", fields);
  return POST(new Request("http://localhost/api/incoming-text", { method: "POST", body: new URLSearchParams(fields), headers: { "x-twilio-signature": signature } }));
}

describe("a text from a worker", () => {
  it("takes the shift with a plain yes, and frees the next person with a plain no", async () => {
    const [first, second] = [createMemoryStore(), createMemoryStore()];
    const [one, two] = [await askSomebody(first), await askSomebody(second)];
    expect(await takeText(first, one.workerId, " Yes! ")).toContain("The shift is yours");
    expect((await offerNow(first, one.id)).status).toBe("accepted");
    await takeText(second, two.workerId, "no");
    const queue = (await second.offers()).filter(({ seatId }) => seatId === two.seatId).sort((a, b) => a.position - b.position);
    expect(queue.slice(0, 2).map(({ status }) => status)).toEqual(["declined", "sent"]);
  });

  it("leaves everything else to the recruiter", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const store = createMemoryStore();
    const offer = await askSomebody(store);
    await takeText(store, offer.workerId, "yes but I will be 30 min late");
    expect(await offerNow(store, offer.id)).toMatchObject({ status: "sent", reply: { text: "yes but I will be 30 min late" } });
  });

  it("does not guess which of two shifts a yes is about", async () => {
    const store = createMemoryStore();
    const offer = await askSomebody(store);
    await store.saveOffers([{ ...offer, id: "another", token: "another", shiftId: "another" }]);
    expect(await takeText({ ...store, shifts: store.shifts }, offer.workerId, "yes")).toContain("more than one");
    expect((await offerNow(store, offer.id)).status).toBe("sent");
  });
});

describe("Twilio", () => {
  it("gets one text when two screens move the same queue", async () => {
    const store = createMemoryStore();
    const offer = await askSomebody(store);
    const queued = (await store.offers()).find(({ seatId, status }) => seatId === offer.seatId && status === "queued")!;
    const due = { ...queued, status: "sent" as const, sentAt: offer.sentAt };
    expect(await store.saveOffers([due])).toEqual([due]);
    expect(await store.saveOffers([due])).toEqual([]);
  });

  it("is called with the number from the table, and the answer comes back through the signed address", async () => {
    const twilio = vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json({ sid: "SM1" }, { status: 201 }));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const store = companyStore;
    const offer = await askSomebody(store);
    await db.query("insert into worker_phones (worker_id, phone) values ($1, $2)", [offer.workerId, PHONE]);

    await twilioSms(db, { sid: "AC1", authToken: "token", from: "+15550199" }).send({ workerId: offer.workerId, text: "Hello" });
    const [url, request] = twilio.mock.calls.at(-1)!;
    expect(String(url)).toBe("https://api.twilio.com/2010-04-01/Accounts/AC1/Messages.json");
    expect(Object.fromEntries(request!.body as URLSearchParams)).toEqual({ To: PHONE, From: "+15550199", Body: "Hello" });

    expect((await textBack("yes", { token: "another token" })).status).toBe(401);
    expect(await (await textBack("yes", { from: "+15550111" })).text()).not.toContain("<Message>");
    expect(await (await textBack("yes")).text()).toContain("The shift is yours");
    expect((await offerNow(store, offer.id)).status).toBe("accepted");
  });

  it("says no without stopping the queue", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json({ code: 21610 }, { status: 400 }));
    await expect(twilioSms(db, { sid: "AC1", authToken: "token", from: "+15550199" }).send({ workerId: String((await db.query("select worker_id from worker_phones"))[0].worker_id), text: "Hello" })).rejects.toThrow("21610");
  });
});

it("runs the scheduled job only with the secret", async () => {
  const call = (secret: string) => runJob(new Request("http://localhost/api/cron/offers", { headers: { authorization: `Bearer ${secret}` } }));
  expect((await call("")).status).toBe(404);
  vi.stubEnv("CRON_SECRET", "a secret");
  expect((await call("another")).status).toBe(401);
  expect((await call("a secret")).status).toBe(200);
});
