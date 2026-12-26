import { describe, expect, it } from "vitest";
import { seatToFill, lanesOf } from "@/lib/coverage";
import { chartTop } from "@/lib/scale";

const seat = (worker: string | null, state = "open") => ({ worker, state });
const full = { id: "full", seats: [seat("Ben")] };
const short = { id: "short", seats: [seat("Ana"), seat(null)] };

describe("empty seats", () => {
  it("works first on a seat nobody was asked about", () => {
    const asked = { seats: [seat(null, "asking")] };
    expect(seatToFill([asked, short])?.state).toBe("open");
    expect(seatToFill([asked])?.state).toBe("asking");
    expect(seatToFill([full])).toBeNull();
  });

  it("puts a shift on the first row that is free by the time it starts", () => {
    const shift = (startsAt: string, endsAt: string) => ({ startsAt: `2026-12-17T${startsAt}`, endsAt: `2026-12-17T${endsAt}` });
    expect(lanesOf([shift("05:00", "13:30"), shift("06:00", "14:30"), shift("13:30", "22:00"), shift("14:00", "22:30")])).toEqual([0, 1, 0, 2]);
  });
});

describe("the scale of a chart", () => {
  it("ends at a round number above the highest column", () => {
    expect([1, 7, 46, 50, 51, 10_637].map(chartTop)).toEqual([2, 8, 50, 50, 60, 12_000]);
  });
});
