import { overtimeMinutes, weekMinutes, weeksOf } from "./hours";
import { CERTIFICATES, ROLES } from "./roles";
import { clockText, dateOf, durationText, fullDate, HOUR, shortDate, toMinutes } from "./time";
import type { Client, Shift, ShiftTime, Worker } from "./types";

export const MIN_REST = 10 * HOUR;

export type BlockRule = "do-not-return" | "certificate" | "overlap" | "rest" | "hours" | "drive";
export type Block = { rule: BlockRule; reason: string };

type Question = {
  worker: Worker;
  shift: Pick<Shift, "role"> & ShiftTime;
  client: Client;
  /** Every other shift this person is booked for in the weeks around this one. */
  booked: ShiftTime[];
  driveMinutes: number;
};

/** The hard rules. An empty list means this person may take the shift. */
export function findBlocks({ worker, shift, client, booked, driveMinutes }: Question): Block[] {
  const blocks: Block[] = [];

  const banned = client.doNotReturn.find((entry) => entry.workerId === worker.id);
  if (banned) blocks.push({ rule: "do-not-return", reason: `${client.name} asked not to send this person back` });

  // A card has to be valid until the shift ends, which for a night shift is the next day.
  const lastDay = dateOf(shift.endsAt);
  for (const id of ROLES[shift.role].certificates) {
    const card = worker.certificates.find((certificate) => certificate.id === id);
    if (!card) blocks.push({ rule: "certificate", reason: `No ${CERTIFICATES[id].toLowerCase()}` });
    else if (card.expires < lastDay) blocks.push({ rule: "certificate", reason: `${CERTIFICATES[id]} expires ${fullDate(card.expires)}` });
  }

  const start = toMinutes(shift.startsAt);
  const end = toMinutes(shift.endsAt);
  for (const other of booked) {
    const otherStart = toMinutes(other.startsAt);
    const otherEnd = toMinutes(other.endsAt);
    if (otherStart < end && otherEnd > start) {
      blocks.push({ rule: "overlap", reason: `Already works ${shortDate(other.startsAt)}, ${clockText(other.startsAt)} – ${clockText(other.endsAt)}` });
      continue;
    }
    const rest = otherEnd <= start ? start - otherEnd : otherStart - end;
    if (rest < MIN_REST) {
      const when = otherEnd <= start ? `after the shift that ends at ${clockText(other.endsAt)}` : `before the shift that starts at ${clockText(other.startsAt)}`;
      blocks.push({ rule: "rest", reason: `Only ${durationText(rest)} of rest ${when}` });
    }
  }

  if (!client.paysOvertime && overtimeMinutes(shift, booked) > 0) {
    const total = Math.max(...weeksOf(shift).map((week) => weekMinutes([...booked, shift], week)));
    blocks.push({ rule: "hours", reason: `Would reach ${durationText(total)} this week, and the client does not pay overtime` });
  }

  if (driveMinutes > worker.maxDriveMinutes) {
    blocks.push({ rule: "drive", reason: `${driveMinutes} min drive, their limit is ${worker.maxDriveMinutes} min` });
  }
  return blocks;
}
