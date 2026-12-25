import { describe, expect, it } from "vitest";
import { advance, judgeYes, nextSendTime, queueOffers, skipAhead } from "@/lib/offers";
import { offer } from "./helpers";

const at = (clock: string) => `2026-12-16T${clock}`;
const statuses = (offers: { status: string }[]) => offers.map((o) => o.status);
const queue = [offer(1), offer(2), offer(3)];

describe("offer queue", () => {
  it("asks at most five people, in ranking order", () => {
    let n = 0;
    const offers = queueOffers({ seatId: "s", shiftId: "x", workerIds: ["a", "b", "c", "d", "e", "f"], newId: () => String(n++) });
    expect(offers.map((o) => o.workerId)).toEqual(["a", "b", "c", "d", "e"]);
    expect(new Set(offers.flatMap((o) => [o.id, o.token])).size).toBe(10);
  });

  it("asks the first person at once and the second after ten minutes", () => {
    const started = advance(queue, at("17:00"));
    expect(statuses(started)).toEqual(["sent", "queued", "queued"]);
    expect(statuses(advance(started, at("17:09")))).toEqual(["sent", "queued", "queued"]);
    expect(statuses(advance(started, at("17:10")))).toEqual(["sent", "sent", "queued"]);
  });

  it("gives the same send times when nobody looked for half an hour", () => {
    const late = advance(advance(queue, at("17:00")), at("17:31"));
    expect(late.map((o) => o.sentAt)).toEqual([at("17:00"), at("17:10"), at("17:20")]);
  });

  it("does not wait after a no", () => {
    const declined = [offer(1, { status: "declined", sentAt: at("17:00"), answeredAt: at("17:03") }), offer(2)];
    expect(nextSendTime(declined, at("17:03"))).toBe(at("17:03"));
    expect(advance(declined, at("17:03"))[1].sentAt).toBe(at("17:03"));
  });

  it("stops when somebody said yes or nobody is left", () => {
    expect(nextSendTime([offer(1, { status: "accepted", sentAt: at("17:00") }), offer(2)], at("18:00"))).toBeNull();
    expect(nextSendTime([offer(1, { status: "sent", sentAt: at("17:00") })], at("18:00"))).toBeNull();
  });

  it("can ask the next person early", () => {
    expect(statuses(skipAhead(advance(queue, at("17:00")), at("17:02")))).toEqual(["sent", "sent", "queued"]);
  });
});

describe("a yes", () => {
  const sent = offer(1, { status: "sent", sentAt: at("17:00") });
  const start = "2026-12-17T06:00";

  it("wins a free seat, even after the wait is over", () => expect(judgeYes(sent, null, start, at("19:00"))).toBe("accepted"));
  it("is safe to press twice", () => expect(judgeYes({ ...sent, status: "accepted" }, "w1", start, at("17:05"))).toBe("already-yours"));
  it("comes too late when the seat is taken", () => expect(judgeYes(sent, "w2", start, at("17:05"))).toBe("taken"));
  it("does not count once the shift has started or before the text was sent", () => {
    expect(judgeYes(sent, null, start, start)).toBe("closed");
    expect(judgeYes(offer(2), null, start, at("17:05"))).toBe("closed");
  });
});
