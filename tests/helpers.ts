import type { Client, Offer, Shift, ShiftTime, Worker } from "@/lib/types";

export const time = (startsAt: string, endsAt: string, breakMinutes = 30): ShiftTime => ({ startsAt, endsAt, breakMinutes });

export const worker = (changes: Partial<Worker> = {}): Worker => ({
  id: "ana",
  name: "Ana Ruiz",
  district: "Conley",
  spot: { east: 0, north: 0 },
  maxDriveMinutes: 40,
  certificates: [{ id: "forklift", expires: "2027-06-01" }],
  payFloors: {},
  ratings: {},
  ...changes,
});

export const client = (changes: Partial<Client> = {}): Client => ({
  id: "cold",
  name: "Cold Client",
  contact: { name: "Pat", email: "pat@cold.example" },
  paysOvertime: false,
  rates: [{ role: "forklift", bill: 3000, pay: 2000 }],
  doNotReturn: [],
  ...changes,
});

export const forkliftShift = (startsAt = "2026-12-17T06:00", endsAt = "2026-12-17T14:30"): Pick<Shift, "role"> & ShiftTime => ({ role: "forklift", ...time(startsAt, endsAt) });

export const offer = (position: number, changes: Partial<Offer> = {}): Offer => ({
  id: `o${position}`,
  token: `t${position}`,
  seatId: "seat",
  shiftId: "shift",
  workerId: `w${position}`,
  position,
  status: "queued",
  sentAt: null,
  answeredAt: null,
  reply: null,
  ...changes,
});

/** Mon to Thu, 8 paid hours each, before a Friday shift. */
export const fourDays = ["14", "15", "16", "17"].map((day) => time(`2026-12-${day}T06:00`, `2026-12-${day}T14:30`));
