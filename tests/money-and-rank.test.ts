import { describe, expect, it } from "vitest";
import { addMargins, marginShare, ownPay, seatMargin } from "@/lib/margin";
import { byRank, scoreWorker, type Facts } from "@/lib/rank";
import { payrollCsv } from "@/adapters/payroll";
import { client, forkliftShift, fourDays, worker } from "./helpers";

const friday = forkliftShift("2026-12-18T06:00", "2026-12-18T16:30");

describe("margin of one seat", () => {
  it("takes pay and burden from the bill", () => {
    // 8 h: bill $240, pay $160, burden 14% of pay.
    expect(seatMargin(forkliftShift(), worker(), client(), [])).toMatchObject({ bill: 24_000, pay: 16_000, overtimePremium: 0, burden: 2_240, margin: 5_760 });
  });

  it("uses the person's own minimum when it is higher", () => {
    expect(seatMargin(forkliftShift(), worker({ payFloors: { forklift: 2100 } }), client(), []).pay).toBe(16_800);
  });

  it("bills the overtime premium only when the client agreed to it", () => {
    // 32 h before, 10 h now: 2 h of overtime.
    const without = seatMargin(friday, worker(), client(), fourDays);
    expect(without).toMatchObject({ overtimeMinutes: 120, bill: 30_000, pay: 20_000, overtimePremium: 2_000, burden: 3_080, margin: 4_920 });
    expect(seatMargin(friday, worker(), client({ paysOvertime: true }), fourDays).bill).toBe(33_000);
  });

  it("adds up", () => {
    const one = seatMargin(forkliftShift(), worker(), client(), []);
    const total = addMargins([one, one]);
    expect(total.margin).toBe(11_520);
    expect(marginShare(total)).toBeCloseTo(0.24);
    expect(marginShare(addMargins([]))).toBe(0);
  });
});

describe("what a worker is told about pay", () => {
  it("is the hourly rate and the total, with the person's own minimum", () => {
    expect(ownPay(forkliftShift(), worker({ payFloors: { forklift: 2100 } }), client(), [])).toEqual({ hourly: 2100, overtimeHourly: 3150, overtimeMinutes: 0, total: 16_800 });
  });

  it("adds time and a half over 40 hours, whether or not the client pays for it", () => {
    // 8 h at $20 and 2 h at $30.
    const expected = { hourly: 2000, overtimeHourly: 3000, overtimeMinutes: 120, total: 22_000 };
    expect(ownPay(friday, worker(), client(), fourDays)).toEqual(expected);
    expect(ownPay(friday, worker(), client({ paysOvertime: true }), fourDays)).toEqual(expected);
  });
});

describe("ranking", () => {
  const facts: Facts = { booked60: 20, shown60: 20, driveMinutes: 15, shiftsThisWeek: 1, clientRating: 4.6 };
  const total = (changes: Partial<Facts>) => scoreWorker({ ...facts, ...changes }).total;

  it("prefers people who show up, live near, had less work and are liked by the client", () => {
    expect(total({})).toBeGreaterThan(total({ shown60: 17 }));
    expect(total({})).toBeGreaterThan(total({ driveMinutes: 35 }));
    expect(total({})).toBeGreaterThan(total({ shiftsThisWeek: 3 }));
    expect(total({})).toBeGreaterThan(total({ clientRating: 3 }));
  });

  it("explains every point and never leaves 0 to 100", () => {
    const best = scoreWorker({ booked60: 5, shown60: 5, driveMinutes: 0, shiftsThisWeek: 0, clientRating: 5 });
    expect(best.total).toBe(100);
    expect(best.factors.reduce((sum, f) => sum + f.outOf, 0)).toBe(100);
    expect(total({ shown60: 0, driveMinutes: 200, shiftsThisWeek: 9, clientRating: 1 })).toBe(0);
  });

  it("gives a new person a fair chance", () => {
    expect(total({ booked60: 0, shown60: 0, clientRating: null })).toBeGreaterThan(total({ shown60: 15 }));
  });

  it("breaks ties by less work, then by name", () => {
    const score = scoreWorker(facts);
    const list = [
      { name: "Zoe", score, facts },
      { name: "Bo", score, facts },
      { name: "Max", score, facts: { ...facts, shiftsThisWeek: 0 } },
    ];
    expect(list.sort(byRank).map((p) => p.name)).toEqual(["Max", "Bo", "Zoe"]);
  });
});

describe("payroll file", () => {
  it("writes hours and disarms spreadsheet formulas", () => {
    expect(payrollCsv([{ worker: '=1+1 "x"', regularMinutes: 2400, overtimeMinutes: 90 }])).toBe(
      'Worker,Regular hours,Overtime hours\r\n"\'=1+1 ""x""",40.00,1.50',
    );
  });
});
