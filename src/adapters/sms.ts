import { createHmac, timingSafeEqual } from "node:crypto";
import { companyDatabase } from "@/company/database";
import type { Db } from "@/lib/shared-state";

export type TextMessage = { workerId: string; text: string };

export interface Sms {
  send(message: TextMessage): Promise<void>;
}

/** The public demo keeps its texts here. Nothing leaves the computer. */
export const sentTexts: TextMessage[] = [];
const memorySms: Sms = {
  async send(message) {
    sentTexts.push(message);
  },
};

type Account = { sid: string; authToken: string; from: string };

export const twilioSms = (db: Db, { sid, authToken, from }: Account): Sms => ({
  async send({ workerId, text }) {
    const [row] = await db.query("select phone from worker_phones where worker_id = $1", [workerId]);
    if (!row) throw new Error(`Worker ${workerId} has no phone number`);
    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST",
      headers: { authorization: `Basic ${Buffer.from(`${sid}:${authToken}`).toString("base64")}` },
      body: new URLSearchParams({ To: String(row.phone), From: from, Body: text }),
      signal: AbortSignal.timeout(10_000),
    });
    // The answer of Twilio repeats the phone number, so only its error code goes to the log.
    if (!response.ok) throw new Error(`Twilio refused the text: ${response.status}, code ${(await response.json().catch(() => null))?.code ?? "unknown"}`);
  },
});

/** Real texts need the agency's own tables and an account at Twilio. */
export function currentSms(): Sms {
  const db = companyDatabase();
  const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: authToken, TWILIO_FROM: from } = process.env;
  return db && sid && authToken && from ? twilioSms(db, { sid, authToken, from }) : memorySms;
}

/** Twilio signs the address it calls and every field, sorted by name. */
export function twilioSignature(authToken: string, url: string, fields: Record<string, string>) {
  const signed = url + Object.keys(fields).sort().map((name) => name + fields[name]).join("");
  return createHmac("sha1", authToken).update(signed).digest("base64");
}

export function isFromTwilio(authToken: string, url: string, fields: Record<string, string>, signature: string | null) {
  const given = Buffer.from(signature ?? "");
  const expected = Buffer.from(twilioSignature(authToken, url, fields));
  return given.length === expected.length && timingSafeEqual(given, expected);
}
