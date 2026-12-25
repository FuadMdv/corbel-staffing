import { timeRange, type LocalTime } from "./time";

const dollarsAndCents = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const wholeDollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export const money = (cents: number) => dollarsAndCents.format(cents / 100);
export const dollars = (cents: number) => wholeDollars.format(cents / 100);
export const percent = (share: number) => `${(share * 100).toFixed(1)}%`;
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "23.5 h", for drawings where the full wording does not fit. */
export const shortHours = (minutes: number) => `${(Math.round(minutes / 6) / 10).toLocaleString("en-US")} h`;

export const initials = (name: string) => name.split(" ").map((part) => part[0]).slice(0, 2).join("");

/** "5 AM – 1:30 PM", with the minutes only when they matter. */
export const plainRange = (from: LocalTime, to: LocalTime) => timeRange(from, to).replaceAll(":00", "");
