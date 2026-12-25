import type { LocalDate, LocalTime } from "./time";

export const ROLE_IDS = ["picker", "packer", "loader", "forklift", "line", "sanitation"] as const;
export type RoleId = (typeof ROLE_IDS)[number];

export const CERTIFICATE_IDS = ["forklift", "food", "chemical"] as const;
export type CertificateId = (typeof CERTIFICATE_IDS)[number];

/** Miles east and north of downtown Atlanta. */
export type Spot = { east: number; north: number };

export type Certificate = { id: CertificateId; expires: LocalDate };

export type Worker = {
  id: string;
  name: string;
  district: string;
  spot: Spot;
  maxDriveMinutes: number;
  certificates: Certificate[];
  /** The lowest hourly pay this person has agreed to for some kinds of work, in cents. */
  payFloors: Partial<Record<RoleId, number>>;
  /** Average rating from each client, 1 to 5. */
  ratings: Record<string, number>;
};

/** Hourly, in cents. */
export type Rate = { role: RoleId; bill: number; pay: number };

export type DoNotReturn = { workerId: string; reason: string; since: LocalDate };

export type Client = {
  id: string;
  name: string;
  contact: { name: string; email: string };
  paysOvertime: boolean;
  rates: Rate[];
  doNotReturn: DoNotReturn[];
};

export type Site = { id: string; clientId: string; name: string; district: string; spot: Spot; bring: string };

export type SeatOutcome = "planned" | "worked" | "no-show" | "unfilled";
export type Seat = { id: string; workerId: string | null; outcome: SeatOutcome; hoursApproved: boolean };

export type ShiftTime = { startsAt: LocalTime; endsAt: LocalTime; breakMinutes: number };
export type Shift = ShiftTime & { id: string; siteId: string; role: RoleId; seats: Seat[]; orderId?: string };

export type OfferStatus = "queued" | "sent" | "accepted" | "declined" | "closed";

export type Reply = {
  text: string;
  receivedAt: LocalTime;
  /** Null when the text has not been read by AI. A person always decides. */
  reading: { meaning: "yes" | "no" | "question"; summary: string } | null;
};

export type Offer = {
  id: string;
  /** The secret part of the link in the worker's text message. */
  token: string;
  seatId: string;
  shiftId: string;
  workerId: string;
  position: number;
  status: OfferStatus;
  sentAt: LocalTime | null;
  answeredAt: LocalTime | null;
  reply: Reply | null;
};
