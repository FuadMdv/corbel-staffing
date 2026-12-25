import { describe, expect, it } from "vitest";
import { seatToFill, splitShifts } from "@/lib/coverage";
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

  it("keeps full shifts apart, but never the one that is open on the screen", () => {
    expect(splitShifts([full, short], "short")).toEqual({ short: [short], full: [full] });
    expect(splitShifts([full, short], "full")).toEqual({ short: [full, short], full: [] });
  });
});

describe("the scale of a chart", () => {
  it("ends at a round number above the highest column", () => {
    expect([1, 7, 46, 50, 51, 10_637].map(chartTop)).toEqual([2, 8, 50, 50, 60, 12_000]);
  });
});
