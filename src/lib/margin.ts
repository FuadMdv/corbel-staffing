import { overtimeMinutes, paidMinutes } from "./hours";
import { ROLES } from "./roles";
import type { Client, Rate, Shift, ShiftTime, Worker } from "./types";

/** The agency wants to keep at least this share of what it bills. */
export const MARGIN_TARGET = 0.22;

/** All amounts in cents, for one seat on one shift. */
export type Margin = {
  minutes: number;
  overtimeMinutes: number;
  payRate: number;
  bill: number;
  pay: number;
  overtimePremium: number;
  burden: number;
  margin: number;
};

/** A person's agreed minimum wins over a lower rate on the client's card. */
export const payRateFor = (worker: Worker, rate: Rate) => Math.max(rate.pay, worker.payFloors[rate.role] ?? 0);

export function rateFor(client: Client, role: Rate["role"]): Rate {
  const rate = client.rates.find((r) => r.role === role);
  if (!rate) throw new Error(`${client.name} has no agreed rate for ${ROLES[role].name}`);
  return rate;
}

export function seatMargin(shift: Pick<Shift, "role"> & ShiftTime, worker: Worker, client: Client, booked: ShiftTime[]): Margin {
  const rate = rateFor(client, shift.role);
  const payRate = payRateFor(worker, rate);
  const minutes = paidMinutes(shift);
  const overtime = overtimeMinutes(shift, booked);

  // Overtime is time and a half. The client covers the extra half only if the contract says so.
  const bill = Math.round((rate.bill * (minutes + (client.paysOvertime ? overtime / 2 : 0))) / 60);
  const pay = Math.round((payRate * minutes) / 60);
  const overtimePremium = Math.round((payRate * overtime) / 2 / 60);
  const burden = Math.round(((pay + overtimePremium) * ROLES[shift.role].burden) / 10_000);

  return { minutes, overtimeMinutes: overtime, payRate, bill, pay, overtimePremium, burden, margin: bill - pay - overtimePremium - burden };
}

/** What a worker may know about money: their own pay for one shift, in cents. Picked field by field, so nothing else can slip in. */
export function ownPay(shift: Pick<Shift, "role"> & ShiftTime, worker: Worker, client: Client, booked: ShiftTime[]) {
  const { payRate, pay, overtimePremium, overtimeMinutes } = seatMargin(shift, worker, client, booked);
  return { hourly: payRate, overtimeHourly: Math.round(payRate * 1.5), overtimeMinutes, total: pay + overtimePremium };
}

export type MarginTotal = Omit<Margin, "payRate">;

export function addMargins(items: Margin[]): MarginTotal {
  const sum = (key: keyof MarginTotal) => items.reduce((total, item) => total + item[key], 0);
  return {
    minutes: sum("minutes"),
    overtimeMinutes: sum("overtimeMinutes"),
    bill: sum("bill"),
    pay: sum("pay"),
    overtimePremium: sum("overtimePremium"),
    burden: sum("burden"),
    margin: sum("margin"),
  };
}

export const marginShare = (total: { margin: number; bill: number }) => (total.bill ? total.margin / total.bill : 0);
