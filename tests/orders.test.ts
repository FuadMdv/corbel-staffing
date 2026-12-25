import { describe, expect, it } from "vitest";
import { readOrder, readReply } from "@/lib/ai";
import { headcountWarning, lineTimes, openQuestions, questionsFor, type OrderContext, type RequestLine } from "@/lib/orders";

const context: OrderContext = { sites: [{ id: "a", name: "Site A" }, { id: "b", name: "Site B" }], agreedRoles: ["picker"], today: "2026-12-16" };
const full: RequestLine = { id: "1", quote: "six pickers", role: "picker", siteId: "a", date: "2026-12-18", starts: "06:00", ends: "14:30", people: 6 };
const asks = (changes: Partial<RequestLine>) => questionsFor({ ...full, ...changes }, context).map((q) => q.field);

describe("questions about an order", () => {
  it("asks nothing when everything is known", () => expect(asks({})).toEqual([]));
  it("asks for every missing fact", () => {
    expect(asks({ role: null, siteId: null, date: null, starts: null, ends: null, people: null })).toEqual(["role", "siteId", "date", "starts", "ends", "people"]);
  });
  it("stops work without an agreed rate", () => expect(asks({ role: "forklift" })).toEqual(["role"]));
  it("stops days that have started or are far away", () => {
    expect(asks({ date: "2026-12-16" })).toEqual(["date"]);
    expect(asks({ date: "2026-12-30" })).toEqual([]);
    expect(asks({ date: "2026-12-31" })).toEqual(["date"]);
  });
  it("asks about a shift of an unlikely length", () => {
    expect(asks({ ends: "18:00" })).toEqual([]);
    expect(asks({ ends: "18:30" })).toEqual(["ends"]);
    expect(asks({ ends: "09:00" })).toEqual(["ends"]);
  });
  it("ends a night shift on the next day", () => {
    expect(lineTimes({ ...full, starts: "22:00", ends: "06:30" })).toEqual({ startsAt: "2026-12-18T22:00", endsAt: "2026-12-19T06:30", breakMinutes: 30 });
  });
  it("compares the lines with the number in the email", () => {
    expect(headcountWarning({ totalPeople: 6 }, [full])).toBeNull();
    expect(headcountWarning({ totalPeople: 8 }, [full])).toContain("8 people");
    expect(headcountWarning({ totalPeople: null }, [full])).toBeNull();
  });
});

describe("answers from AI", () => {
  const email = { text: "six pickers", receivedAt: "2026-12-16T10:00", sites: context.sites };

  it("refuses an answer that does not fit the schema", async () => {
    await expect(readOrder(email, async () => ({ lines: [{ quote: "six pickers", role: "boss" }] }))).rejects.toThrow();
    await expect(readReply("ok", async () => ({ meaning: "maybe", summary: "?" }))).rejects.toThrow();
  });

  it("never sends pay or bill rates to the model", async () => {
    let sent = "";
    await readOrder(email, async (request) => {
      sent = request.instructions + request.content;
      return { lines: [], totalPeople: null, notes: [] };
    });
    expect(sent).toContain("six pickers");
    expect(sent).not.toMatch(/\$|cents|bill/i);
  });
});

describe("questions of a whole order", () => {
  it("asks the same thing about two lines once", () => {
    const lines = [{ ...full, id: "a", siteId: null }, { ...full, id: "b", siteId: null }];
    expect(openQuestions(lines, context).map((q) => [q.field, q.lineIds])).toEqual([["siteId", ["a", "b"]]]);
  });
});
