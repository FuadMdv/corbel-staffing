import { describe, expect, it } from "vitest";
import { findBlocks } from "@/lib/eligibility";
import { overtimeMinutes, paidMinutes, shortestRest, weekMinutes, weeksOf } from "@/lib/hours";
import { endAfter, weekStartOf } from "@/lib/time";
import { client, forkliftShift, fourDays, time, worker } from "./helpers";

const check = (changes: Partial<Parameters<typeof findBlocks>[0]> = {}) =>
  findBlocks({ worker: worker(), shift: forkliftShift(), client: client(), booked: [], driveMinutes: 20, ...changes });
const friday = forkliftShift("2026-12-18T06:00", "2026-12-18T14:30");

describe("time", () => {
  it("starts the week on Monday", () => {
    expect(weekStartOf("2026-12-17")).toBe("2026-12-14");
    expect(weekStartOf("2026-12-20")).toBe("2026-12-14");
    expect(weekStartOf("2026-12-21")).toBe("2026-12-21");
  });

  it("moves an end time past midnight to the next day", () => {
    expect(endAfter("2026-12-31T22:00", "06:30")).toBe("2027-01-01T06:30");
    expect(endAfter("2026-12-17T06:00", "14:30")).toBe("2026-12-17T14:30");
  });
});

describe("rest around a shift", () => {
  const shift = time("2026-12-17T06:00", "2026-12-17T14:30");
  it("takes the shorter side", () => {
    const before = time("2026-12-16T06:00", "2026-12-16T14:30");
    const after = time("2026-12-18T01:00", "2026-12-18T09:00");
    expect(shortestRest(shift, [before])).toBe(15.5 * 60);
    expect(shortestRest(shift, [before, after])).toBe(10.5 * 60);
  });
  it("is unknown without other shifts", () => expect(shortestRest(shift, [])).toBeNull());
});

describe("weekly hours", () => {
  it("does not pay the break", () => expect(paidMinutes(time("2026-12-17T22:00", "2026-12-18T06:30"))).toBe(8 * 60));

  it("splits a Sunday night shift between two weeks", () => {
    const night = time("2026-12-20T22:00", "2026-12-21T06:30");
    expect(weeksOf(night)).toEqual(["2026-12-14", "2026-12-21"]);
    expect(weekMinutes([night], "2026-12-14")).toBe(2 * 60);
    expect(weekMinutes([night], "2026-12-21")).toBe(6 * 60);
  });

  it("keeps a shift that ends exactly at midnight in one week", () => {
    expect(weeksOf(time("2026-12-20T16:00", "2026-12-21T00:00"))).toEqual(["2026-12-14"]);
  });

  it("starts overtime only after exactly 40 hours", () => {
    expect(overtimeMinutes(friday, fourDays)).toBe(0);
    expect(overtimeMinutes(forkliftShift("2026-12-18T06:00", "2026-12-18T14:31"), fourDays)).toBe(1);
  });
});

describe("who may take a shift", () => {
  it("lets a fitting person through", () => expect(check()).toEqual([]));

  it("respects the client's do-not-return list", () => {
    const banned = client({ doNotReturn: [{ workerId: "ana", reason: "Late", since: "2026-11-01" }] });
    expect(check({ client: banned })[0].rule).toBe("do-not-return");
  });

  it("names the missing or expired card", () => {
    expect(check({ worker: worker({ certificates: [] }) })[0].reason).toBe("No forklift card");
    const expired = worker({ certificates: [{ id: "forklift", expires: "2026-12-16" }] });
    expect(check({ worker: expired })[0].reason).toBe("Forklift card expires Dec 16, 2026");
  });

  it("needs a card that is valid until a night shift ends", () => {
    const night = forkliftShift("2026-12-17T22:00", "2026-12-18T06:30");
    const lastDay = (expires: string) => check({ shift: night, worker: worker({ certificates: [{ id: "forklift", expires }] }) });
    expect(lastDay("2026-12-17")).toHaveLength(1);
    expect(lastDay("2026-12-18")).toEqual([]);
  });

  it("finds an overlap with a shift that crosses midnight", () => {
    const night = time("2026-12-16T22:00", "2026-12-17T06:30");
    expect(check({ booked: [night] })[0].rule).toBe("overlap");
  });

  it("asks for ten hours of rest, not a minute less", () => {
    expect(check({ booked: [time("2026-12-16T12:00", "2026-12-16T20:00")] })).toEqual([]);
    const short = check({ booked: [time("2026-12-16T12:01", "2026-12-16T20:01")] });
    expect(short[0].reason).toBe("Only 9 h 59 min of rest after the shift that ends at 8:01 PM");
  });

  it("checks the rest before the next shift too", () => {
    expect(check({ booked: [time("2026-12-18T00:29", "2026-12-18T06:00")] })[0].rule).toBe("rest");
  });

  it("allows exactly 40 hours and stops at the next minute", () => {
    expect(check({ shift: friday, booked: fourDays })).toEqual([]);
    const longer = forkliftShift("2026-12-18T06:00", "2026-12-18T14:31");
    expect(check({ shift: longer, booked: fourDays })[0].rule).toBe("hours");
    expect(check({ shift: longer, booked: fourDays, client: client({ paysOvertime: true }) })).toEqual([]);
  });

  it("keeps to the drive a person agreed to", () => {
    expect(check({ driveMinutes: 40 })).toEqual([]);
    expect(check({ driveMinutes: 41 })[0].reason).toBe("41 min drive, their limit is 40 min");
  });
});
