import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/incoming-email/route";
import { getStore } from "@/data/store";
import { signatureOf } from "@/server/incoming-email";

const SECRET = "a secret for this test";
beforeEach(() => void vi.stubEnv("INCOMING_EMAIL_SECRET", SECRET).stubEnv("ANTHROPIC_API_KEY", "a key for this test"));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

/** What the API would send back. The SDK, the schema and our checks are the real ones. */
const claudeAnswers = (answer: unknown) =>
  vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
    Response.json({ id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-6", stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(answer) }], usage: { input_tokens: 1, output_tokens: 1 } }),
  );

function incoming(email: object, { timestamp = Math.floor(Date.now() / 1000), secret = SECRET } = {}) {
  const body = JSON.stringify(email);
  return new Request("http://localhost/api/incoming-email", { method: "POST", body, headers: { "x-timestamp": String(timestamp), "x-signature": signatureOf(secret, String(timestamp), body) } });
}
const statusOf = async (email: object) => (await (await POST(incoming(email))).json()).status;

const EMAIL = { messageId: "<1842@redfern.example>", from: "Priya.Nolan@redfern.example", name: "Priya Nolan", subject: "Saturday", text: "Hi, 3 loaders on Saturday at Fairburn, 7 am to 3:30 pm please." };
const READING = {
  lines: [{ quote: "3 loaders on Saturday at Fairburn, 7 am to 3:30 pm", role: "loader", siteId: "redfern-fairburn", date: "2026-12-19", starts: "07:00", ends: "15:30", people: 3 }],
  totalPeople: null,
  notes: [],
};
const orders = () => getStore().orders();

describe("an order from the mailbox", () => {
  it("waits for a person, and is taken once, also when it arrives twice at the same moment", async () => {
    const claude = claudeAnswers(READING);
    const before = (await orders()).length;
    const from = (await getStore().clients()).find(({ id }) => id === "redfern")!.contact.email.toUpperCase();
    const answers = await Promise.all([statusOf({ ...EMAIL, from }), statusOf({ ...EMAIL, from })]);
    expect(answers.sort()).toEqual(["added", "already here"]);

    claude.mockClear();
    expect(await statusOf({ ...EMAIL, from })).toBe("already here");
    expect(claude).not.toHaveBeenCalled();

    expect(await orders()).toHaveLength(before + 1);
    expect((await orders())[0]).toMatchObject({ clientId: "redfern", from: "Priya Nolan", subject: "Saturday", status: "waiting", lines: [{ role: "loader", people: 3, siteId: "redfern-fairburn" }] });
  });

  it("is not read when the sender is no client", async () => {
    const claude = claudeAnswers(READING);
    expect(await statusOf({ ...EMAIL, from: "somebody@elsewhere.example" })).toBe("not a client");
    expect(claude).not.toHaveBeenCalled();
  });

  it("is not lost when Claude is away: the sender hears about it and tries again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const before = (await orders()).length;
    const [client] = await getStore().clients();
    claudeAnswers("not an order");
    expect((await POST(incoming({ ...EMAIL, messageId: "<1843@redfern.example>", from: client.contact.email }))).status).toBe(502);
    expect(await orders()).toHaveLength(before);
  });
});

describe("the address the mailbox calls", () => {
  it("takes only fresh requests signed with the secret", async () => {
    expect((await POST(incoming(EMAIL, { secret: "another secret" }))).status).toBe(401);
    expect((await POST(incoming(EMAIL, { timestamp: Math.floor(Date.now() / 1000) - 301 }))).status).toBe(401);
    expect((await POST(new Request("http://localhost/", { method: "POST", body: "{}" }))).status).toBe(401);
    expect((await POST(incoming({ from: "somebody" }))).status).toBe(400);
    vi.stubEnv("INCOMING_EMAIL_SECRET", "");
    expect((await POST(incoming(EMAIL))).status).toBe(404);
  });
});
