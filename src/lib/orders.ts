import { z } from "zod";
import { breakFor } from "./hours";
import { ROLES } from "./roles";
import { addDays, dateOf, DAY, endAfter, HOUR, toMinutes, type LocalDate, type LocalTime } from "./time";
import { ROLE_IDS, type RoleId, type ShiftTime, type Site } from "./types";

/** One shift request on its way from an email to the schedule. Anything the email left out is null. */
export const requestLineSchema = z.object({
  id: z.string().min(1).max(60),
  /** The words in the email this line comes from. */
  quote: z.string().max(400),
  role: z.enum(ROLE_IDS).nullable(),
  siteId: z.string().max(60).nullable(),
  date: z.iso.date().nullable(),
  starts: z.iso.time({ precision: -1 }).nullable(),
  ends: z.iso.time({ precision: -1 }).nullable(),
  people: z.number().int().min(1).max(40).nullable(),
});
export type RequestLine = z.infer<typeof requestLineSchema>;

export type Order = {
  id: string;
  clientId: string;
  from: string;
  subject: string;
  text: string;
  receivedAt: LocalTime;
  status: "waiting" | "confirmed" | "set aside";
  lines: RequestLine[];
  /** How many people the email asks for in total, when it says so. */
  totalPeople: number | null;
  /** Things in the email that are not a shift request. A person reads them. */
  notes: string[];
};

/** What the rules need to know about the client. The browser gets this too, so questions clear while you type. */
export type OrderContext = { sites: Pick<Site, "id" | "name">[]; agreedRoles: RoleId[]; today: LocalDate };

export type LineField = "role" | "siteId" | "date" | "starts" | "ends" | "people";
export type Question = { field: LineField; text: string };

const DAYS_AHEAD = 14;
const LONGEST = 12 * HOUR;
const SHORTEST = 4 * HOUR;

export const orderDates = (received: LocalDate) => Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(received, i + 1));

export function lineTimes(line: RequestLine): ShiftTime | null {
  if (!line.date || !line.starts || !line.ends) return null;
  const startsAt = `${line.date}T${line.starts}`;
  const endsAt = endAfter(startsAt, line.ends);
  return { startsAt, endsAt, breakMinutes: breakFor(toMinutes(endsAt) - toMinutes(startsAt)) };
}

/** Everything that still has to be answered before this line can become a shift. */
export function questionsFor(line: RequestLine, { sites, agreedRoles, today }: OrderContext): Question[] {
  const questions: Question[] = [];
  const ask = (field: LineField, text: string) => questions.push({ field, text });

  if (!line.role) ask("role", "What kind of work is it?");
  else if (!agreedRoles.includes(line.role)) ask("role", `No agreed rate for ${ROLES[line.role].name.toLowerCase()} yet`);

  if (!sites.some((site) => site.id === line.siteId)) ask("siteId", "Which site is it for?");

  if (!line.date) ask("date", "Which day?");
  else if (line.date <= today) ask("date", "This day has already started");
  else if (toMinutes(line.date) > toMinutes(today) + DAYS_AHEAD * DAY) ask("date", "This is more than two weeks away");

  if (!line.starts) ask("starts", "When does it start?");
  if (!line.ends) ask("ends", "When does it end?");
  const times = lineTimes(line);
  if (times) {
    const length = toMinutes(times.endsAt) - toMinutes(times.startsAt);
    if (length > LONGEST || length < SHORTEST) ask("ends", `That makes ${length / HOUR} hours. Is it right?`);
  }

  if (!line.people) ask("people", "How many people?");
  return questions;
}

export type OpenQuestion = Question & { lineIds: string[] };

/** The questions of a whole order. The same question about several lines is asked once, and its answer fits all of them. */
export function openQuestions(lines: RequestLine[], context: OrderContext): OpenQuestion[] {
  const open: OpenQuestion[] = [];
  for (const line of lines) {
    for (const question of questionsFor(line, context)) {
      const same = open.find((q) => q.field === question.field && q.text === question.text);
      if (same) same.lineIds.push(line.id);
      else open.push({ ...question, lineIds: [line.id] });
    }
  }
  return open;
}

/** Warns when the lines do not add up to the number of people the email asks for. */
export function headcountWarning(order: Pick<Order, "totalPeople">, lines: RequestLine[]): string | null {
  const sum = lines.reduce((total, line) => total + (line.people ?? 0), 0);
  if (order.totalPeople === null || order.totalPeople === sum) return null;
  return `The email asks for ${order.totalPeople} people, these lines add up to ${sum}`;
}

export type OrderReading = {
  lines: Omit<RequestLine, "id">[];
  totalPeople: number | null;
  notes: string[];
};

const plain = (text: string) => text.replace(/\s+/g, " ").trim().toLowerCase();

/** Keeps only what the email really says and what the lists allow. Everything else becomes a question. */
export function checkReading(reading: OrderReading, email: { text: string; receivedAt: LocalTime }, sites: Pick<Site, "id">[]): OrderReading {
  const text = plain(email.text);
  const dates = orderDates(dateOf(email.receivedAt));
  const known = reading.lines.filter((line) => line.quote.trim() && text.includes(plain(line.quote)));
  const dropped = reading.lines.length - known.length;
  return {
    totalPeople: reading.totalPeople,
    notes: dropped ? [...reading.notes, `${dropped} line${dropped === 1 ? " was" : "s were"} left out, because the email does not contain those words`] : reading.notes,
    lines: known.map((line) => ({
      ...line,
      date: line.date && dates.includes(line.date) ? line.date : null,
      // With a single site there is nothing to ask.
      siteId: sites.length === 1 ? sites[0].id : (sites.find((site) => site.id === line.siteId)?.id ?? null),
    })),
  };
}
