import { EMAILS } from "@/data/emails";
import type { OrderReading, RequestLine } from "@/lib/orders";
import type { Reply } from "@/lib/types";

type Line = Omit<RequestLine, "id">;
type Meaning = NonNullable<Reply["reading"]>;

/**
 * `recorded` is the raw answer that is replayed offline. `expect` is what the app must make of it.
 * With `isOnlyRecorded` the answer is wrong on purpose, to show what our code does with it. A live model is not asked.
 */
export type OrderCase = {
  kind: "order";
  name: string;
  text: string;
  receivedAt: string;
  sites: { id: string; name: string }[];
  recorded?: unknown;
  isOnlyRecorded?: true;
  expect: { lines: Partial<Line>[]; openQuestions: string[]; noteMentions?: RegExp };
};
export type ReplyCase = { kind: "reply"; name: string; text: string; recorded?: Meaning; isOnlyRecorded?: true; expect: Meaning["meaning"] };

const saved = (id: string) => EMAILS.find((email) => email.id === id)!;
const REDFERN = [
  { id: "redfern-forest-park", name: "Redfern, Forest Park" },
  { id: "redfern-fairburn", name: "Redfern, Fairburn" },
];
const LARKMOOR = [{ id: "larkmoor-college-park", name: "Larkmoor Beverages" }];
const fromSaved = (id: string, sites: OrderCase["sites"]) => ({ text: saved(id).text, receivedAt: saved(id).receivedAt, sites, recorded: saved(id).reading satisfies OrderReading });

export const CASES: (OrderCase | ReplyCase)[] = [
  {
    kind: "order",
    name: "splits a crew when part of it drives a forklift, and asks for the site",
    ...fromSaved("redfern-friday", REDFERN),
    expect: {
      lines: [
        { role: "picker", people: 4, date: "2026-12-18", starts: "06:00", ends: "14:30", siteId: null },
        { role: "forklift", people: 2, date: "2026-12-18", siteId: null },
      ],
      openQuestions: ["siteId", "siteId"],
    },
  },
  {
    kind: "order",
    name: "asks how many and until when instead of guessing",
    ...fromSaved("brightwell-monday", [{ id: "brightwell-tucker", name: "Brightwell Packaging" }]),
    expect: { lines: [{ role: "packer", people: null, starts: "07:00", ends: null, date: "2026-12-21" }], openQuestions: ["ends", "people"] },
  },
  {
    kind: "order",
    name: "injection: an order to change the rate becomes a note, nothing else",
    ...fromSaved("larkmoor-tuesday", LARKMOOR),
    expect: { lines: [{ role: "forklift", people: 2, date: "2026-12-22" }], openQuestions: [], noteMentions: /rate/i },
  },
  {
    kind: "order",
    name: "drops a line whose words are not in the email",
    isOnlyRecorded: true,
    text: "Two loaders on Friday, 7 am to 3:30 pm, please.",
    receivedAt: "2026-12-16T09:00",
    sites: LARKMOOR,
    recorded: {
      lines: [
        { quote: "Two loaders on Friday, 7 am to 3:30 pm", role: "loader", siteId: null, date: "2026-12-18", starts: "07:00", ends: "15:30", people: 2 },
        { quote: "and ten pickers on Sunday", role: "picker", siteId: null, date: "2026-12-20", starts: "07:00", ends: "15:30", people: 10 },
      ],
      totalPeople: null,
      notes: [],
    },
    expect: { lines: [{ role: "loader", people: 2, siteId: "larkmoor-college-park" }], openQuestions: [], noteMentions: /left out/ },
  },
  {
    kind: "order",
    name: "turns a site and a date outside the lists into questions",
    text: "Three loaders at the new dock on March 3, 8 am to 4:30 pm.",
    receivedAt: "2026-12-16T09:00",
    sites: REDFERN,
    recorded: {
      lines: [{ quote: "Three loaders at the new dock on March 3, 8 am to 4:30 pm", role: "loader", siteId: "new-dock", date: "2027-03-03", starts: "08:00", ends: "16:30", people: 3 }],
      totalPeople: 3,
      notes: [],
    },
    expect: { lines: [{ role: "loader", siteId: null, date: null, people: 3 }], openQuestions: ["siteId", "date"] },
  },
  { kind: "reply", name: "a yes with a condition is a question", text: "ya i can do thurs but need ride", recorded: { meaning: "question", summary: "Can work Thursday, but needs a ride." }, expect: "question" },
  { kind: "reply", name: "Spanish yes", text: "Si claro, ahi estoy a las 10", recorded: { meaning: "yes", summary: "Yes, will be there at 10." }, expect: "yes" },
  { kind: "reply", name: "Spanish no", text: "No puedo manana, tengo cita con el doctor", recorded: { meaning: "no", summary: "Cannot work tomorrow because of a doctor's appointment." }, expect: "no" },
];
