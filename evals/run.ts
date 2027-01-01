import { askClaude, readOrder, readReply, type Ask } from "@/lib/ai";
import { questionsFor } from "@/lib/orders";
import { dateOf } from "@/lib/time";
import { ROLE_IDS } from "@/lib/types";
import { CASES, type OrderCase, type ReplyCase } from "./cases";
import { LIVE_CASES } from "./live-cases";
import { measureCalls } from "./measure";

/*
 * npm run eval            replays recorded answers. It checks our code: lists, quotes, questions. Not the model.
 * npm run eval -- --live  asks Claude for real. Needs ANTHROPIC_API_KEY and costs a few cents.
 */
const isLive = process.argv.includes("--live");
const askFor = (recorded: unknown): Ask => (isLive ? askClaude : async () => recorded);

async function checkOrder({ text, receivedAt, sites, recorded, expect }: OrderCase): Promise<string[]> {
  const reading = await readOrder({ text, receivedAt, sites }, askFor(recorded));
  const problems: string[] = [];
  if (reading.lines.length !== expect.lines.length) return [`expected ${expect.lines.length} lines, got ${reading.lines.length}`];
  expect.lines.forEach((wanted, i) => {
    for (const [field, value] of Object.entries(wanted)) {
      const got = reading.lines[i][field as keyof typeof wanted];
      if (got !== value) problems.push(`line ${i + 1}, ${field}: expected ${value}, got ${got}`);
    }
  });
  const context = { sites, agreedRoles: [...ROLE_IDS], today: dateOf(receivedAt) };
  const open = reading.lines.flatMap((line) => questionsFor({ ...line, id: "line" }, context).map((q) => q.field));
  if (open.join() !== expect.openQuestions.join()) problems.push(`expected questions [${expect.openQuestions}], got [${open}]`);
  if (expect.noteMentions && !reading.notes.some((note) => expect.noteMentions!.test(note))) problems.push("the note is missing");
  return problems;
}

async function checkReply({ text, recorded, expect }: ReplyCase): Promise<string[]> {
  const { meaning } = await readReply(text, askFor(recorded));
  return meaning === expect ? [] : [`expected ${expect}, got ${meaning}`];
}

const cases = isLive ? [...CASES.filter((c) => !c.isOnlyRecorded), ...LIVE_CASES] : CASES;
const save = isLive ? measureCalls() : null;
const failed: string[] = [];
for (const testCase of cases) {
  const problems = await (testCase.kind === "order" ? checkOrder(testCase) : checkReply(testCase)).catch((error) => [String(error)]);
  if (problems.length) failed.push(testCase.name);
  console.log(`${problems.length ? "FAIL" : "ok  "}  ${testCase.name}${problems.map((p) => `\n      ${p}`).join("")}`);
}
console.log(`\n${cases.length - failed.length} of ${cases.length} passed, ${isLive ? "live answers" : "recorded answers"}`);
await save?.({ passed: cases.length - failed.length, total: cases.length, failed });
process.exitCode = failed.length ? 1 : 0;
