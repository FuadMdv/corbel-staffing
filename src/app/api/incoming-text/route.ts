import { isFromTwilio } from "@/adapters/sms";
import { companyDatabase } from "@/company/database";
import { getStore } from "@/data/store";
import { takeText } from "@/server/incoming-text";

const escapeXml = (text: string) => text.replace(/[<>&]/g, (sign) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[sign]!);
const answer = (text?: string) =>
  new Response(`<?xml version="1.0" encoding="UTF-8"?><Response>${text ? `<Message>${escapeXml(text)}</Message>` : ""}</Response>`, { headers: { "content-type": "text/xml" } });

/** Twilio calls this when a worker texts back. There is no session here: the signature is the key. */
export async function POST(request: Request) {
  const db = companyDatabase();
  const { TWILIO_AUTH_TOKEN: authToken, APP_URL: appUrl } = process.env;
  if (!db || !authToken || !appUrl) return Response.json({ error: "Texts are not set up" }, { status: 404 });

  const fields = Object.fromEntries(new URLSearchParams(await request.text()));
  if (!isFromTwilio(authToken, new URL("/api/incoming-text", appUrl).href, fields, request.headers.get("x-twilio-signature"))) {
    return Response.json({ error: "The signature is wrong" }, { status: 401 });
  }
  const [worker] = await db.query("select worker_id from worker_phones where phone = $1", [fields.From ?? ""]);
  // An unknown number gets no answer, so nobody can find out whose numbers are here.
  if (!worker || !fields.Body?.trim()) return answer();
  return answer(await takeText(getStore(), String(worker.worker_id), fields.Body));
}
